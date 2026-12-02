'use strict';
// Pedagogical annotations are separate from, and preserve, the official text.
const oralPlans={
 '10-0':[['Roles and responsibilities in clinical trials','should be clear','and documented appropriately.'],['roles','responsibilities','clear','documented']],
 '10.1-0':[['The sponsor may transfer','or the investigator may delegate','their tasks, duties or functions','(hereafter referred to as activities),','but they retain overall responsibility','for their respective activities.'],['transfer','delegate','retain','responsibility']],
 '10.2-0':[['Agreements should clearly define','the roles, activities and responsibilities','for the clinical trial','and be documented appropriately.'],['agreements','clearly','define','responsibilities','documented']],
 '10.2-1':[['Where activities have been transferred or delegated to service providers,','the responsibility for the conduct of the trial,','including quality and integrity of the trial data,','resides with the sponsor or investigator, respectively.'],['responsibility','quality','integrity','sponsor','investigator']],
 '10.3-0':[['The sponsor or investigator','should maintain appropriate oversight','of the aforementioned activities.'],['maintain','oversight','aforementioned']],
 '11-0':[['Investigational products used in a clinical trial','should be manufactured','in accordance with applicable Good Manufacturing Practice (GMP) standards','and be managed','in accordance with the product specifications and the trial protocol.'],['products','manufactured','standards','managed','specifications','protocol']],
 '11.1-0':[['Investigational products used in a clinical trial','should be manufactured','in accordance with applicable GMP standards.'],['products','manufactured','applicable','standards']],
 '11.2-0':[['Measures should be in place','to ensure that the investigational product','provided to trial participants','retains its quality.'],['ensure','product','retains','quality']],
 '11.3-0':[['Investigational products should be used','in accordance with the protocol','and relevant trial documents.'],['products','protocol','relevant','documents']]
};
const soundTips={
 oversight:['/ˈəʊvəsaɪt/','重音在第一个音节。先听单词，再把它放回 oversight of the aforementioned activities。'],
 delegate:['/ˈdelɪɡeɪt/','这里是动词，词尾为 /ɡeɪt/。先分清 /e/ 与 /eɪ/，再读完整单词。'],
 retain:['/rɪˈteɪn/','重音在第二个音节 /teɪn/；/eɪ/ 从 /e/ 滑向 /ɪ/，结尾 /n/ 舌尖抵上齿龈。'],
 aforementioned:['/əˌfɔːˈmenʃənd/','主重音在 /men/。/ʃ/ 时嘴唇稍向前，气流从舌面与上腭之间通过。'],
 integrity:['/ɪnˈteɡrəti/','主重音在 /teɡ/。先听主重音所在音节，再读 quality and integrity。'],
 applicable:['/əˈplɪkəbəl/','这里示范一种常见读法；重音在 /plɪ/，/p/ 双唇闭合后放开。其他口音可能有不同的重音位置。'],
 protocol:['/ˈprəʊtəkɒl/','主重音在第一个音节。先读 protocol，再读 the trial protocol。'],
 responsibilities:['/rɪˌspɒnsəˈbɪlətiz/','主重音在 /bɪ/。先读完整单词，再放回 roles and responsibilities。']
};
let oralPart=0,oralStage=0;
function renderOralCoach(){
 const host=$('oralCoach');if(!host)return;host.replaceChildren();oralPart=0;oralStage=0;
 const curatedPlan=oralPlans[current.id];
 const plan=curatedPlan||[current.en.split(/(?<=[,;:])\s+/u),[]];
 host.append(el('h3','','口语练习'),el('p','note',curatedPlan?'以下为学习提示，非官方原文标记。/ 表示可选句段停顿；加粗为建议句子重音，可随表达重点调整。':'练习句段按原文标点划分。/ 表示可选停顿。'));
 const marked=el('p','oral-marked');plan[0].forEach((part,i)=>{if(i)marked.append(el('span','pause-mark',' / '));for(const token of part.split(/(\s+)/)){const key=token.toLowerCase().replace(/[^a-z]/g,'');marked.append(el(plan[1].includes(key)?'strong':'span','',token))}});host.append(marked);
 const step=el('p','oral-step'),phrase=el('p','oral-phrase'),actions=el('div','controls');
 const update=()=>{step.textContent=oralStage===0?'① 听示范':oralStage===1?'② 跟读句段 '+(oralPart+1)+' / '+plan[0].length:oralStage===2?'③ 回到整句':'④ 对照回听';phrase.textContent=oralStage===1?plan[0][oralPart]:oralStage===3?'回听自己的录音，先只关注一个目标：句段边界是否清楚，关键词是否突出。':current.en;play.textContent=oralStage===1?'▶ 听本段':'▶ 听整句';next.textContent=oralStage===0?'开始分段跟读':oralStage===1&&oralPart<plan[0].length-1?'下一个句段':oralStage===1?'练习整句':oralStage===2?'对照回听':'重新练习';replay.hidden=oralStage!==3;previous.hidden=oralStage!==1;previous.disabled=oralPart===0};
 const play=button('▶ 听整句',()=>toggleSpeech(oralStage===1?plan[0][oralPart]:current.en,play,oralStage===1?'▶ 听本段':'▶ 听整句'),'secondary');
 const previous=button('上一个句段',()=>{if(oralStage===1&&oralPart>0){stopSpeech();oralPart--;update()}},'secondary');
 const next=button('开始分段跟读',()=>{stopSpeech();if(oralStage===1&&oralPart<plan[0].length-1)oralPart++;else if(oralStage<3)oralStage++;else{oralPart=0;oralStage=0}update()},'secondary');
 const replay=button('▶ 回听我的录音',()=>{if(!recordUrl){toast('请先录制当前句子。');return}stopSpeech();$('audio').currentTime=0;$('audio').play().catch(()=>toast('请使用录音播放器播放。'))},'secondary');actions.append(play,previous,next,replay);host.append(step,phrase,actions);update();
 const relevant=Object.keys(soundTips).filter(w=>current.en.toLowerCase().includes(w));
 if(relevant.length){const d=el('details','sound-tips');d.append(el('summary','','发音练习提示（非录音诊断）'));relevant.forEach(word=>{const [ipa,tip]=soundTips[word];const row=el('div','sound-tip');row.append(el('strong','',word+' '+ipa),el('p','',tip),button('▶ 听单词',()=>speak(word),'secondary'));d.append(row)});host.append(d)}
 host.append(el('p','note','个性化音素、重音和语调评估尚未接入；这些提示不是对你实际发音的判断。'));
}
