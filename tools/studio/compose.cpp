// Composes existing product pixels on the studio plate. No design changes.
#include <opencv2/imgcodecs.hpp>
#include <opencv2/imgproc.hpp>
#include <iostream>
#include <fstream>
#include <sstream>
#include <algorithm>
using namespace cv;
using namespace std;
static float sat(float v){return min(1.f,max(0.f,v));}
static float sm(float v){v=sat(v);return v*v*(3-2*v);}
static int strip(Mat img,bool vert,bool flipped){
 int len=vert?img.rows:img.cols, depth=vert?img.cols:img.rows, stop=0;
 for(int j=0;j<depth*.16;j++){
   int n=0;int pos=flipped?depth-j-1:j;
   for(int i=0;i<len;i++){auto p=img.at<Vec3b>(vert?i:pos,vert?pos:i);if(max({p[0],p[1],p[2]})<153)n++;}
   if(n>len*.90)stop=j+1;
 }
 return stop?stop+max(1,depth/500):0;
}
int main(int argc,char**argv){
 if(argc<5){cerr<<"compose SOURCE SR_IMAGE PLATE OUTPUT_PREFIX [white] [coverage] [dx] [dy]\n";return 2;}
 setNumThreads(1);
 Mat original=imread(argv[1]),full=imread(argv[2]),bg=imread(argv[3]);
 if(original.empty()||full.empty()||bg.empty())return 3;
 const int sw=original.cols,sh=original.rows;
 const int white=argc>5?atoi(argv[5]):249;
 const double coverage=argc>6?atof(argv[6]):.867;
 int bx=strip(original,true,false),by=strip(original,false,false),ex=strip(original,true,true),ey=strip(original,false,true);
 Mat rgba=imread(argv[1],IMREAD_UNCHANGED),alpha;
 if(rgba.channels()==4){
   extractChannel(rgba,alpha,3);
   double minAlpha;
   minMaxLoc(alpha,&minAlpha);
   if(minAlpha>=255)alpha.release(); else bx=by=ex=ey=0;
 }
 int factor=full.cols/sw;
 if(factor<1||full.cols!=factor*sw||full.rows!=factor*sh)return 4;
 Rect clean(bx*factor,by*factor,full.cols-(bx+ex)*factor,full.rows-(by+ey)*factor);
 if(clean.width<12||clean.height<12)return 5;
 Mat fg=full(clean).clone();
 // Analyze at a bounded resolution to limit memory. Keep light painted tubes and logos.
 if(max(fg.cols,fg.rows)>2280){double sc=2280./max(fg.cols,fg.rows);resize(fg,fg,Size(),sc,sc,INTER_AREA);}
 int w=fg.cols,h=fg.rows,side=max(w,h);
 Mat d(h,w,CV_8U);
 for(int y=0;y<h;y++){const auto* p=fg.ptr<Vec3b>(y);auto* m=d.ptr<uchar>(y);for(int x=0;x<w;x++){
    float lo=min({p[x][0],p[x][1],p[x][2]}),hi=max({p[x][0],p[x][1],p[x][2]});
    m[x]=saturate_cast<uchar>(lo*.76f+hi*.24f);
 }}
 Mat mask=d<white;
 if(!alpha.empty()){resize(alpha,alpha,mask.size(),0,0,INTER_LINEAR);mask=alpha>20;}
 if(argc>=11){
  int x=clamp(cvRound((atoi(argv[9])-bx)*w/double(sw-bx-ex)),0,w);
  int y=clamp(cvRound((atoi(argv[10])-by)*h/double(sh-by-ey)),0,h);
  mask(Rect(x,y,w-x,h-y)).setTo(0);
 }
 // Keep very small enclosed bright highlights. Remove only isolated noise.
 Mat labels,stats,centers;
 int lab=connectedComponentsWithStats(mask,labels,stats,centers,8,CV_32S);
 vector<int> keep(lab);
 int minarea=max(4,(int)(side*side*.000009));
 for(int i=1;i<lab;i++)keep[i]=(stats.at<int>(i,CC_STAT_AREA)>minarea);
 for(int i=0;i<w*h;i++)mask.data[i]=keep[labels.ptr<int>()[i]]?255:0;
 if(!countNonZero(mask))return 6;
 Mat neg=255-mask;
 lab=connectedComponentsWithStats(neg,labels,stats,centers,8,CV_32S);
 keep.assign(lab,0);
 for(int i=1;i<lab;i++)keep[i]=stats.at<int>(i,CC_STAT_AREA)<minarea*3;
 for(int i=0;i<w*h;i++)if(keep[labels.ptr<int>()[i]])mask.data[i]=255;
 Mat hand;
 if(argc>=12 && string(argv[11])!="-"){
   hand=Mat(h,w,CV_8U,Scalar(128));ifstream f(argv[11]);if(!f)return 11;
   string line;
   while(getline(f,line)){
     istringstream s(line);int flag,x,y;
     if(!(s>>flag))continue;
     vector<Point> pts;while(s>>x>>y)pts.emplace_back(cvRound((x-bx)*(w-1.)/(sw-bx-ex-1)),cvRound((y-by)*(h-1.)/(sh-by-ey-1)));
     if(pts.size()<3)return 12;
     fillPoly(hand,vector<vector<Point>>{pts},Scalar(flag?255:0));
   }
   mask.setTo(0,hand==0);mask.setTo(255,hand==255);
 }
 Mat core=(d<(white-15))&mask;
 if(!alpha.empty())core=mask;
 if(!hand.empty())core.setTo(255,hand==255);
 Rect box=boundingRect(core);
 if(box.area()<100)return 7;
 int maxlen=max(box.width,box.height);
 double dark=mean(d,core)[0];
 double width=maxlen*(double)max(sw,sh)/side;
 int out=width>=3350?4096:(width>=772||width*factor>=1620?2048:width*factor>=880?1280:720);
 // A narrow tone-aware feather removes the baked white matte from edges.
 Mat outer,inner,local;
 int rad=clamp(factor,2,5);
 auto kernel=getStructuringElement(MORPH_ELLIPSE,Size(rad*2+1,rad*2+1));
 erode(mask,inner,kernel);erode(d,local,kernel);
 Mat cut(fg.size(),CV_8UC4,Scalar::all(0));
 for(int y=0;y<h;y++){
  auto* p=fg.ptr<Vec3b>(y);auto* dst=cut.ptr<Vec4b>(y);
  for(int x=0;x<w;x++)if(mask.at<uchar>(y,x)){
   if(!alpha.empty()){
     int a=alpha.at<uchar>(y,x);dst[x][3]=a;
     for(int k=0;k<3;k++)dst[x][k]=saturate_cast<uchar>(p[x][k]*a/255.);
     continue;
   }
   float a=1;float t=d.at<uchar>(y,x),m=local.at<uchar>(y,x);
   if(!inner.at<uchar>(y,x)){
     a=sat((white-t)/max(9.f,(white-m)*.79f));
     a=sm(a)*.55f+a*.45f;
   }
   if(white==226 && y>box.y+box.height*.68f){
     float fade=sm((y-box.y-box.height*.68f)/(box.height*.14f))*sm((t-174.f)/51.f);
     a*=1-.96f*fade;
   }
   if(!hand.empty() && hand.at<uchar>(y,x)==255)a=1;
   for(int k=0;k<3;k++)dst[x][k]=saturate_cast<uchar>(p[x][k]-(1-a)*min(250.f,(float)white));
   dst[x][3]=saturate_cast<uchar>(255*a);
  }
 }
 int pad=max(1,(int)(maxlen*.008));Rect roi=(box+Size(pad*2,pad*2)-Point(pad,pad))&Rect(0,0,w,h);
 double sc=coverage*out/maxlen;
 Mat prod;resize(cut(roi),prod,Size(),sc,sc,sc<1?INTER_AREA:INTER_CUBIC);
 int left=(out-prod.cols)/2,top=(out-prod.rows)/2;
 // Lower wide products so the feet sit on the floor, keeping everything in frame.
 top=max(top,(int)(.78*out-prod.rows));
 if(argc>7)left+=cvRound(atof(argv[7])*out);
 if(argc>8)top+=cvRound(atof(argv[8])*out);
 if(top<0||left<0||left+prod.cols>out||top+prod.rows>out)return 8;
 Mat scene;resize(bg,scene,{out,out},0,0,INTER_CUBIC);
 // Simulate contact shadows from the lower silhouette, never paint over the device.
 const int N=448;
 Mat soft=Mat::zeros(N,N,CV_8U),contact=soft.clone(),bounce=soft.clone(),sil;
 extractChannel(prod,sil,3);resize(sil,sil,{cvRound(N*prod.cols/(double)out),cvRound(N*prod.rows/(double)out)},0,0,INTER_AREA);
 int l=cvRound((double)left*N/out),t=cvRound((double)top*N/out);
 int base=sil.rows+t-1;
 int contacts=0;
 for(int x=0;x<sil.cols;x++){
   int b=sil.rows-1;while(b>0&&sil.at<uchar>(b,x)<112)b--;
   if(t+b<max((int)(base-.24*N),(int)(N*.595)))continue;
   contacts++;
   int px=l+x,by=t+b;
   line(contact,{px,by-1},{px,by+2},Scalar(232));
   line(soft,{px,by-5},{px,by+8},Scalar(220));
   for(int k=1;k<min(N-by,b+1);k++)bounce.at<uchar>(by+k,px)=cvRound(sil.at<uchar>(b-k,x)*.26*exp(-k/14.));
 }
 GaussianBlur(soft,soft,{0,0},13,7);GaussianBlur(contact,contact,{0,0},3.5,1.65);GaussianBlur(bounce,bounce,{0,0},2,3);
 resize(soft,soft,scene.size());resize(contact,contact,scene.size());resize(bounce,bounce,scene.size());
 // Graphite vignette and a violet pool of light behind the equipment.
 for(int y=0;y<out;y++){
  auto* row=scene.ptr<Vec3b>(y);float v=(float)y/out;
  for(int x=0;x<out;x++){
   float u=(float)x/out,r2=(u-.52f)*(u-.52f)+(v-.435f)*(v-.435f);
   float halo=sat(1.f-r2*3.1f);
   float floor=sm((v-.66f)*13.f),edge=sat(r2*2.0f);
   float shade=sat(1.f-(.84f*soft.at<uchar>(y,x)+.80f*contact.at<uchar>(y,x)+.83f*bounce.at<uchar>(y,x))/255.f);
   float light=(.86f-.34f*edge-.085f*floor)*shade;
   float fill=halo*halo*(1-floor)*clamp((170.f-(float)dark)/100.f,.1f,1.f);
   row[x][0]=saturate_cast<uchar>(row[x][0]*light+halo*14*shade+fill*36);
   row[x][1]=saturate_cast<uchar>(row[x][1]*light+fill*15);
   row[x][2]=saturate_cast<uchar>(row[x][2]*light+halo*3*shade+fill*21);
  }
 }
 for(int y=0;y<prod.rows;y++){
  auto* b=scene.ptr<Vec3b>(top+y)+left;auto* p=prod.ptr<Vec4b>(y);
  for(int x=0;x<prod.cols;x++){
    float a=p[x][3]/255.f;if(a<=.001f)continue;
    for(int k=0;k<3;k++)b[x][k]=saturate_cast<uchar>((1-a)*b[x][k]+p[x][k]);
  }
 }
 string fn=argv[4];for(int n:{360,720,out}){
   Mat dest;if(n==out)dest=scene;else resize(scene,dest,{n,n},0,0,INTER_AREA);
   string name=fn+"-"+(n==out?"hd":to_string(n))+".webp";
   if(!imwrite(name,dest,{IMWRITE_WEBP_QUALITY,n==out?87:n==360?85:84}))return 9;
   if(out==720&&n==720)break;
 }
 if(out==720) { auto bytes=imread(fn+"-hd.webp"); if(bytes.empty())return 9; ifstream a(fn+"-hd.webp",ios::binary);ofstream q(fn+"-720.webp",ios::binary);q<<a.rdbuf(); }
 Mat gray,lap; cvtColor(original,gray,COLOR_BGR2GRAY);Laplacian(gray,lap,CV_32F);Scalar mu,dev;meanStdDev(lap,mu,dev);
 bool clipped=(box.x<=1||box.y<=1||box.br().x>=w-1||box.br().y>=h-1);
 ofstream meta(fn+".json");meta<<"{\"output\":"<<out<<",\"fill\":"<<coverage<<",\"light\":"<<dark<<",\"subject\":"<<cvRound(width)<<",\"edge\":"<<clipped<<",\"border\":"<<(bx+by+ex+ey)<<",\"sharpness\":"<<dev[0]<<",\"contacts\":"<<contacts<<",\"area\":"<<(countNonZero(mask)/(float)box.area())<<"}";
}
