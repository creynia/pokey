#include <stdint.h>
static inline int top(uint32_t m){return 31-__builtin_clz(m);}
static inline int straightTop(uint32_t m){uint32_t a=(m<<1)|((m>>12)&1);uint32_t s=a&(a>>1)&(a>>2)&(a>>3)&(a>>4);return s==0?-1:top(s)+3;}
static inline uint32_t kick(uint32_t m,int n,int sh){uint32_t v=0;for(int i=0;i<n;i++){int t=top(m);v|=t<<sh;sh-=4;m&=~(1u<<t);}return v;}
/* categories: 0 high .. 8 straight flush (royal merged) */
static inline uint32_t evalMasks(uint32_t s0,uint32_t s1,uint32_t s2,uint32_t s3){
  uint32_t f=0; if(__builtin_popcount(s0)>=5)f=s0;else if(__builtin_popcount(s1)>=5)f=s1;else if(__builtin_popcount(s2)>=5)f=s2;else if(__builtin_popcount(s3)>=5)f=s3;
  if(f){int st=straightTop(f); if(st>=0)return (8u<<20)|(st<<16); return (5u<<20)|kick(f,5,16);}
  uint32_t or=s0|s1|s2|s3,p01=s0&s1,p23=s2&s3,m4=p01&p23;
  if(m4){int q=top(m4);return (7u<<20)|(q<<16)|(top(or&~(1u<<q))<<12);}
  uint32_t m3=(p01&(s2|s3))|(p23&(s0|s1)); uint32_t m2=p01|p23|((s0|s1)&(s2|s3));
  if(m3){int t=top(m3);uint32_t r=m2&~(1u<<t); if(r)return (6u<<20)|(t<<16)|(top(r)<<12);}
  int st=straightTop(or); if(st>=0)return (4u<<20)|(st<<16);
  if(m3){int t=top(m3);return (3u<<20)|(t<<16)|kick(or&~(1u<<t),2,12);}
  if(m2){int p1=top(m2);uint32_t r=m2&~(1u<<p1); if(r){int p2=top(r);return (2u<<20)|(p1<<16)|(p2<<12)|(top(or&~((1u<<p1)|(1u<<p2)))<<8);} return (1u<<20)|(p1<<16)|kick(or&~(1u<<p1),3,12);}
  return kick(or,5,16);
}
static inline uint32_t evalCards(const int*c,int n){uint32_t s[4]={0};for(int i=0;i<n;i++)s[c[i]&3]|=1u<<(c[i]>>2);return evalMasks(s[0],s[1],s[2],s[3]);}
