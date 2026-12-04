// デッドボールが、「描かれている打者の体に、実際に当たったとき」だけ起きることの確認（9種×左右）
//  ・以前は「ゾーンの端の1.35倍より外」という固定の位置＋確率で決めていたため、体から10cm以上離れた球もデッドボールになった
import assert from 'node:assert/strict';
import {launchBrowser,attachErrors} from './lib.mjs';
const {b,url}=await launchBrowser();
try{
  const errors=[];
  const p=await b.newPage({viewport:{width:390,height:844}});attachErrors(p,errors);
  await p.goto(url);await p.waitForFunction(()=>window.__dbg);await p.evaluate(()=>{__dbg.gopit();__dbg.optOff();});
  const rows=[];
  for(const team of ['home','away','neko','usagi','kuma','tiger','floppy','alien','human'])for(const left of [false,true]){
    const E=await p.evaluate(([t,l])=>__dbg.bodyEdge(t,l),[team,left]);
    const tag=`${team}${left?'L':'R'}`,w=(d)=>E.sx*d;                       // 体の近い端から d メートル内側（体の側）の x
    const at=(d,y)=>p.evaluate(([t,l,x,yy])=>__dbg.hbpWorld(t,l,x,yy),[team,left,w(E.near+d),y]);
    // ゾーンの中・端は、当たらない（体の近い端は、ゾーンの端より外）
    assert.ok(E.near>E.ZW+0.15,`${tag}：体の近い端 ${E.near} がゾーンの端 ${E.ZW} に近すぎる`);
    for(const [tx,ty] of [[0,0],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1],[1.35,0]])assert.equal(await p.evaluate(([t,l,a,c])=>__dbg.hbpAt(t,l,a,c),[team,left,tx,ty]),false,`${tag}：ゾーン付近（${tx},${ty}）がデッドボールになる`);
    // 体の手前 10cm（ボールの半径より外）は、当たらない。体に食い込む位置は、当たる
    assert.equal(await at(-(E.BALL_R+0.10),0.8),false,`${tag}：体から10cm離れた球が当たる`);
    assert.equal(await at(-(E.BALL_R+0.03),0.8),false,`${tag}：体から3cm離れた球が当たる`);
    assert.equal(await at(0.05,0.8),true,`${tag}：体に食い込む球が当たらない`);
    // 高さ：体の上や足元より下を通る球は、当たらない
    assert.equal(await at(0.05,E.ymax+E.BALL_R+0.1),false,`${tag}：頭の上を通る球が当たる`);
    assert.equal(await at(0.05,E.ymin-E.BALL_R-0.1),false,`${tag}：足元より下を通る球が当たる`);
    // 毎回同じ結果（確率で決めない）
    const r=[];for(let i=0;i<6;i++)r.push(await at(0.05,0.8));assert.ok(r.every(x=>x===true),`${tag}：結果が一定でない`);
    rows.push({tag,near:+E.near.toFixed(3),zoneUnits:+(E.near/E.ZW).toFixed(2)});
  }
  console.log(JSON.stringify(rows.slice(0,4)),'…',rows.length,'件');
  assert.deepEqual(errors,[]);console.log('[]');
}finally{await b.close();}
