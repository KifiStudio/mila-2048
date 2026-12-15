/* Port of Puzzle2048 in Mila Tab5's Juegos.h; original game by Gabriele Cirulli. */
export class Game {
  constructor(seed){this.tiles=Array(16).fill(0);this.score=0;this.rng=(seed>>>0)||1;this.spawn();this.spawn()}
  random(){let r=this.rng; r^=r<<13;r^=r>>>17;r^=r<<5;return this.rng=r>>>0}
  spawn(){const free=[];this.tiles.forEach((v,i)=>{if(!v)free.push(i)});if(free.length){const i=free[this.random()%free.length];this.tiles[i]=this.random()%10?2:4}}
  move(dir){
    if(!Number.isInteger(dir)||dir<0||dir>3)return false;
    let changed=false;
    for(let a=0;a<4;a++){
      const idx=Array.from({length:4},(_,b)=>[a*4+b,a*4+3-b,b*4+a,(3-b)*4+a][dir]);
      const list=idx.map(i=>this.tiles[i]).filter(Boolean), out=[];
      for(let j=0;j<list.length;j++){let v=list[j];if(v===list[j+1]&&v<32768){v*=2;this.score+=v;j++}out.push(v)}
      idx.forEach((i,j)=>{const v=out[j]??0;changed ||= this.tiles[i]!==v;this.tiles[i]=v});
    }
    if(changed)this.spawn();return changed;
  }
  get over(){return this.tiles.every((v,i)=>v&&(v>=32768||(!((i%4<3)&&v===this.tiles[i+1])&&!(i<12&&v===this.tiles[i+4]))))}
  get peak(){return Math.max(...this.tiles)}
}
