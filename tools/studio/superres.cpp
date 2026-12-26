// Luminance-only, residual-limited FSRCNN for product photography.
#include <opencv2/dnn_superres.hpp>
#include <opencv2/imgcodecs.hpp>
#include <opencv2/imgproc.hpp>
#include <iostream>
#include <filesystem>
using namespace cv;
using namespace std;
int main(int argc,char**argv){
 if(argc!=4){cerr<<"superres INPUT OUTPUT MODEL_DIR\n";return 2;}
 setNumThreads(1);Mat in=imread(argv[1],IMREAD_COLOR); if(in.empty())return 3;
 int side=max(in.rows,in.cols);
 if(side>=2048) return 0;
 int s=side<490?4:2;
 auto sr=dnn_superres::DnnSuperResImpl::create();
 string m=side<490?"fsrcnn4.pb":side>=1050?"small.pb":"fsrcnn.pb";
 sr->readModel(string(argv[3])+"/"+m);sr->setModel("fsrcnn",s);
 Mat dest;resize(in,dest,Size(),s,s,INTER_CUBIC);
 // Overlap tiles to avoid seams. Do not infer detail in empty background.
 const int tile=s==4?180:288,b=13;
 for(int y=0;y<in.rows;y+=tile)for(int x=0;x<in.cols;x+=tile){
   Rect area(x,y,min(tile,in.cols-x),min(tile,in.rows-y));
   Rect pad=Rect(x-b,y-b,tile+2*b,tile+2*b)&Rect(0,0,in.cols,in.rows);
   double mn,mx;minMaxLoc(in(area).reshape(1),&mn,&mx);if(mn>248||mx-mn<4)continue;
   Mat out;sr->upsample(in(pad),out);
   for(int j=0;j<area.height*s;j++){
     auto p=dest.ptr<Vec3b>(y*s+j)+x*s;
     auto q=out.ptr<Vec3b>((y-pad.y)*s+j)+(x-pad.x)*s;
     for(int i=0;i<area.width*s;i++){
       int dy=((q[i][0]-p[i][0])+2*(q[i][1]-p[i][1])+q[i][2])/4;
       dy=cvRound(clamp(dy,-24,24)*(s==4?.74:.69));
       for(int k=0;k<3;k++)p[i][k]=saturate_cast<uchar>(p[i][k]+dy);
     }
   }
 }
 // Avoid additional lossy encoding until the final WebP.
 return !imwrite(argv[2],dest,{IMWRITE_PNG_COMPRESSION,1});
}
