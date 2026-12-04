// 試合の情報（#goal）は、3本線のボタン（#goalBtn）で開く：閉じている間は投手にかからない。開いたら読める。球が投げられたら閉じる
import assert from 'node:assert/strict';
import {launchBrowser,attachErrors} from './lib.mjs';
const {b,url}=await launchBrowser();
try{
  const errors=[];
  const p=await b.newPage({viewport:{width:390,height:844}});attachErrors(p,errors);
  await p.goto(url);await p.waitForFunction(()=>window.__dbg);
  const vis=(sel)=>p.evaluate(s=>{const e=document.querySelector(s);return !!e&&!e.hidden&&e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden';},sel);
  // メニュー画面（試合の外）：ボタンは出ない
  assert.equal(await vis('#goalBtn'),false,'試合の外にボタンが出ている');
  // 投げる側（練習）：ボタンだけ。情報は閉じている
  await p.evaluate(()=>{__dbg.gopit();__dbg.optOff();});
  await p.waitForFunction(()=>__dbg.phase==='ready',null,{polling:50,timeout:30000});
  assert.equal(await vis('#goalBtn'),true,'試合中にボタンが出ない');
  assert.equal(await vis('#goal'),false,'情報が、最初から開いている');
  assert.equal(await p.getAttribute('#goalBtn','aria-expanded'),'false');
  assert.match(await p.textContent('#goalBtn'),/☰/);
  // ボタンと情報が、投手の頭にかからない（320・390・1280幅。情報は閉じている状態）
  const apart=(a,c)=>a.right<=c.left||a.left>=c.right||a.bottom<=c.top||a.top>=c.bottom;
  const out=[];
  for(const [width,height] of [[320,568],[390,844],[1280,800]]){
    await p.setViewportSize({width,height});
    const v=await p.evaluate(()=>__dbg.pitcherView('home',0,false));
    const r=await p.evaluate(()=>{const st=document.querySelector('#stage').getBoundingClientRect(),q=document.querySelector('#goalBtn').getBoundingClientRect();return {left:q.left-st.left,right:q.right-st.left,top:q.top-st.top,bottom:q.bottom-st.top};});
    assert.ok(apart(r,v.head),`${width}px：ボタンが投手の頭にかかる ${JSON.stringify({r,head:v.head})}`);
    assert.ok(r.right-r.left>=40&&r.bottom-r.top>=34,`${width}px：ボタンが小さすぎて押しにくい`);
    out.push({width,btn:[Math.round(r.left),Math.round(r.top)],head:[Math.round(v.head.left),Math.round(v.head.top)]});
  }
  console.log(JSON.stringify(out));
  // 開く・閉じる
  await p.setViewportSize({width:390,height:844});
  await p.click('#goalBtn');
  assert.equal(await vis('#goal'),true,'ボタンを押しても情報が開かない');
  assert.equal(await p.getAttribute('#goalBtn','aria-expanded'),'true');
  assert.ok((await p.textContent('#goal')).trim().length>10,'情報が空');
  const g=await p.evaluate(()=>{const q=document.querySelector('#goal').getBoundingClientRect(),w=document.querySelector('#goalBtn').getBoundingClientRect();return {gTop:q.top,bBottom:w.bottom,gRight:q.right,vw:innerWidth};});
  assert.ok(g.gTop>=g.bBottom-1,'情報がボタンにかかる');
  assert.ok(g.gRight<=g.vw,'情報が画面の右にはみ出す');
  await p.click('#goalBtn');
  assert.equal(await vis('#goal'),false,'もう一度押しても閉じない');
  // 球が投げられたら閉じる
  await p.click('#goalBtn');assert.equal(await vis('#goal'),true);
  await p.evaluate(()=>__dbg.pitch());
  await p.waitForFunction(()=>__dbg.phase==='fly',null,{polling:30,timeout:20000});
  assert.equal(await vis('#goal'),false,'球が投げられても、情報が開いたまま');
  assert.deepEqual(errors,[]);console.log('[]');
}finally{await b.close();}
