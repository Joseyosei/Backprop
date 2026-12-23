// Exercise the site's actual rendering/filter functions without browser dependencies.
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'..');
const data=JSON.parse(readFileSync(resolve(root,'courses.json'),'utf8'));
const unis=JSON.parse(readFileSync(resolve(root,'universities.json'),'utf8'));

async function load(file,search='',storage=new Map()){
  const elements=new Map(),events={};
  const element=id=>{
    if(!elements.has(id)) elements.set(id,{
      innerHTML:'',textContent:'',value:'',disabled:false,style:{},
      classList:{toggle(){},add(){},remove(){},contains(){return false}},
      setAttribute(){},scrollIntoView(){},addEventListener(type,fn){this[type]=fn}
    });
    return elements.get(id);
  };
  const location={href:'https://backprop.test/'+search,search};
  const context=vm.createContext({
    URL,URLSearchParams,setTimeout,clearTimeout,console,location,window:{addEventListener(){}},
    history:{replaceState(_,__,url){location.href=String(url)}},
    document:{getElementById:element,querySelectorAll(){return []},addEventListener(type,fn){events[type]=fn}},
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    fetch:async url=>({ok:true,json:async()=>url.includes('universities')?unis:data}),navigator:{}
  });
  const html=readFileSync(resolve(root,file),'utf8');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInContext(script,context);
  await new Promise(setImmediate);
  return {context,element,events,storage,run:code=>vm.runInContext(code,context)};
}

(async()=>{
  for(const file of ['courses.html','dist/courses.html']){
    const app=await load(file,'?catalog=datacamp',new Map([['backprop.v1',JSON.stringify({p2b:1})]]));
    const {run,element}=app;
    assert.equal(run('visible().length'),795);
    assert.match(element('pdone').textContent,/1 \/ 795/);
    const collected=[];
    for(let page=1;page<=17;page++){
      run(`page=${page};render(false)`);
      const ids=[...element('list').innerHTML.matchAll(/class="cb"[^>]*data-id="([^"]+)"/g)].map(m=>m[1]);
      assert.equal(ids.length,page===17?27:48);
      collected.push(...ids);
    }
    assert.equal(new Set(collected).size,795);
    assert.equal(element('next-page').disabled,true);
    run('technology="Python";render()');
    assert.equal(run('page'),1);
    assert.equal(run('visible().length'),179);
    run('technology="all";level="unspecified";render()');
    assert.equal(run('visible().length'),2);
    assert.match(element('list').innerHTML,/Level not specified/);
    run('level="all";cost="free";render()');
    assert.equal(run('visible().length'),32);
    run('cost="all";q="snowflake";render()');
    assert.equal(run('visible().length'),data.courses.filter(c=>c.catalog==='datacamp'&&[c.name,c.why,...c.technologies,...c.provider_topics].join(' ').toLowerCase().includes('snowflake')).length);
    run('q="no-course-matches-this-query";render()');
    assert.equal(run('visible().length'),0);
    assert.match(element('list').innerHTML,/Nothing matches/);
    element('clear').onclick();
    assert.equal(run('visible().length'),data.courses.length);
    assert.equal(app.storage.get('backprop.v1'),'{'+'"p2b":1}');
    element('start-datacamp').onclick();
    run('page=2;render(false)');
    const id=element('list').innerHTML.match(/data-id="([^"]+)"/)[1];
    app.events.change({target:{dataset:{id},checked:true}});
    assert.equal(run('page'),2,'marking complete must not jump to page 1');
    const reload=await load(file,'?catalog=datacamp',app.storage);
    assert.equal(reload.run(`done[${JSON.stringify(id)}]`),1);
    element('start-fde').onclick();
    assert.equal(run('visible().length'),12);
    assert.equal((element('list').innerHTML.match(/class="milestone"/g)||[]).length,7);
    assert.equal(run('catalog'),'all');
    assert.match(element('pdone').textContent,/\/ 12/);
    const linked=await load(file,'?catalog=datacamp&technology=Google+Cloud');
    assert.equal(linked.run('visible().length'),112);
    const invalid=await load(file,'?catalog=invalid&provider=unknown&technology=unknown&track=invalid');
    assert.equal(invalid.run('visible().length'),data.courses.length);
    const expectedTracks={mobile:6,backend:7,frontend:7,architecture:5,cybersecurity:6};
    for(const [track,count] of Object.entries(expectedTracks)){
      const section=await load(file,'?track='+track);
      assert.equal(section.run('visible().length'),count,track+' direct link');
      assert.ok(section.element('track-note').innerHTML.includes(data.tracks[track].name.replaceAll('&','&amp;')));
      assert.equal((section.element('development-grid').innerHTML.match(/data-tr=/g)||[]).length,5);
      const rendered=[...section.element('list').innerHTML.matchAll(/class="cb"[^>]*data-id="([^"]+)"/g)].map(m=>m[1]);
      assert.deepEqual(rendered.sort(),data.courses.filter(c=>c.tracks.includes(track)).map(c=>c.id).sort());
      for(const id of rendered){
        const course=data.courses.find(c=>c.id===id);
        assert.ok(course.sources.includes(course.url),id+' direct source');
        assert.ok(course.prerequisites&&course.cost_note&&course.certificate_note,id+' access details');
      }
      assert.equal(section.element('pdone').textContent,'0 / '+count);
      section.events.change({target:{dataset:{id:rendered[0]},checked:true}});
      const restored=await load(file,'?track='+track,section.storage);
      assert.equal(restored.element('pdone').textContent,'1 / '+count);
      section.run('cost="free";render()');
      assert.equal(section.run('visible().length'),count-(track==='architecture'?1:0));
    }
    for(const [technology,count] of [['iOS',4],['Android',4]]){
      const mobile=await load(file,'?track=mobile&technology='+technology);
      assert.equal(mobile.run('visible().length'),count,technology+' mobile options');
    }
    const empty=await load(file,'?track=mobile&catalog=datacamp');
    assert.equal(empty.run('visible().length'),0);
    assert.equal(empty.element('pbar').style.width,'0%');
    const hf=await load(file,'?provider=hf');
    assert.equal(hf.run('visible().length'),17);
    for(const id of ['hf-context','hf-training-agents','hf-robotics','hf-games','hf-3d']){
      assert.ok(hf.element('list').innerHTML.includes('data-id="'+id+'"'),id+' present in provider filter');
      const course=data.courses.find(c=>c.id===id);
      assert.ok(course.sources.includes(course.url)&&course.url.startsWith('https://huggingface.co/learn/'));
      assert.ok(course.cost_note&&course.certificate_note&&course.prerequisites);
    }
    assert.match(hf.element('list').innerHTML,/credits/);
    assert.match(hf.element('list').innerHTML,/No certificate of completion/);
    const security=await load(file,'?track=cybersecurity');
    assert.match(security.element('list').innerHTML,/Digital badge/);
    assert.match(security.element('list').innerHTML,/CS50 completion certificate/);
    assert.equal(run('esc("<script>\\\"&")'),'&lt;script&gt;&quot;&amp;');
    console.log(file+': DataCamp pagination, new collections, mobile filters, credentials, URLs, progress, FDE and escaping passed');
  }
})().catch(error=>{console.error(error);process.exitCode=1});
