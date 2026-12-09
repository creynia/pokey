#include <stdio.h>
#include <stdlib.h>
#include "ev.h"
static int lowrank(int c){int r=c>>2; if(r==12)return 1; return r<=6?r+2:0;}
static unsigned long long st=88172645463325252ULL;
static unsigned rnd(unsigned n){st^=st<<13;st^=st>>7;st^=st<<17;return (unsigned)((st>>11)%n);}
static void run(int K,int nboards,int*first){
 for(int bi=0;bi<nboards;bi++){
  int d[52];for(int i=0;i<52;i++)d[i]=i;
  for(int i=0;i<5;i++){int j=i+rnd(52-i);int t=d[i];d[i]=d[j];d[j]=t;}
  int bd[5];for(int i=0;i<5;i++)bd[i]=d[i];
  int un[47],nu=0;long long used=0;for(int i=0;i<5;i++)used|=1LL<<bd[i];
  for(int c=0;c<52;c++)if(!(used>>c&1))un[nu++]=c;
  int blm=0;for(int i=0;i<5;i++){int l=lowrank(bd[i]);if(l)blm|=1<<l;}
  static unsigned char cat[47][47],lok[47][47];
  for(int i=0;i<47;i++)for(int j=i+1;j<47;j++){unsigned best=0;
   for(int x=0;x<5;x++)for(int y=x+1;y<5;y++)for(int z=y+1;z<5;z++){int cc[5]={un[i],un[j],bd[x],bd[y],bd[z]};unsigned v=evalCards(cc,5);if(v>best)best=v;}
   cat[i][j]=cat[j][i]=best>>20;
   int li=lowrank(un[i]),lj=lowrank(un[j]);int ok=0;if(li&&lj&&li!=lj){int rem=blm&~(1<<li)&~(1<<lj);ok=__builtin_popcount(rem)>=3;}lok[i][j]=lok[j][i]=ok;}
  long long bc[9]={0},bl=0;int h[5];
  if(K==4){for(h[0]=0;h[0]<47;h[0]++)for(h[1]=h[0]+1;h[1]<47;h[1]++)for(h[2]=h[1]+1;h[2]<47;h[2]++)for(h[3]=h[2]+1;h[3]<47;h[3]++){
    int b=0,l=0;for(int x=0;x<4;x++)for(int y=x+1;y<4;y++){if(cat[h[x]][h[y]]>b)b=cat[h[x]][h[y]];if(lok[h[x]][h[y]])l=1;}bc[b]++;bl+=l;}}
  else{for(h[0]=0;h[0]<47;h[0]++)for(h[1]=h[0]+1;h[1]<47;h[1]++)for(h[2]=h[1]+1;h[2]<47;h[2]++)for(h[3]=h[2]+1;h[3]<47;h[3]++)for(h[4]=h[3]+1;h[4]<47;h[4]++){
    int b=0,l=0;for(int x=0;x<5;x++)for(int y=x+1;y<5;y++){if(cat[h[x]][h[y]]>b)b=cat[h[x]][h[y]];if(lok[h[x]][h[y]])l=1;}bc[b]++;bl+=l;}}
  printf("%s{\"k\":%d,\"board\":[%d,%d,%d,%d,%d],\"cats\":[",*first?"":",\n",K,bd[0],bd[1],bd[2],bd[3],bd[4]);*first=0;
  for(int c=0;c<9;c++)printf("%s%lld",c?",":"",bc[c]);printf("],\"low\":%lld}",bl);
 }}
int main(){int first=1;printf("[\n");run(4,40,&first);run(5,6,&first);printf("\n]\n");}
