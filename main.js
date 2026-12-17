import {balance} from "./rules.js";
import {
 ID,tr,esc,chief,data,projects,money,details,run,readCraft,startProject,settle,discardProject,pendingBatch,progress,progressMixed,batchProjects
} from "./projects.js";

const enabled=()=>game.system.id==="pf2e"&&game.settings.get(ID,"enabled");
const confirm=(title,body,label)=>foundry.applications.api.DialogV2.confirm({
 window:{title},content:`<p>${esc(body)}</p>`,yes:{label},no:{label:tr("Annuler","Cancel")},rejectClose:false
});

Hooks.once("init",()=>{
 game.settings.register(ID,"enabled",{name:"Crafting QOL",hint:tr("Active le suivi d’artisanat pour toute la table.",
  "Enable crafting project tracking for the whole table."),scope:"world",restricted:true,config:true,type:Boolean,default:true,requiresReload:true});
 game.settings.register(ID,"pendingBatch",{scope:"world",config:false,type:Object,default:{}});
});

async function addProject(message,node) {
 const craft=await readCraft(message,node);
 if(!craft)throw Error(tr("Ce résultat ne peut pas être importé.","This result cannot be imported."));
 const {actor,item,deposit,rate}=craft;
 const known=actor.system.crafting?.formulas?.some(formula=>formula.uuid===item.uuid);
 const answer=await foundry.applications.api.DialogV2.wait({
  window:{title:tr("Ouvrir un projet d’artisanat","Open a crafting project")},
  content:`<p>${esc(actor.name)} · ${esc(item.name)}</p>
   <p>${tr("Matériaux","Materials")} · ${esc(money(deposit))}<br>
   ${tr("Réduction quotidienne","Daily reduction")} · ${esc(money(rate))}</p>
   <label>${tr("Jours de préparation restant à jouer","Setup days still to play")}
    <input type="number" name="prep" min="0" max="30" value="0"></label>
   <p>${tr("Laisse 0 si la préparation a déjà eu lieu. Sinon, compte normalement ",
     "Leave this at 0 if setup is already done. Otherwise, normally count ")}${known?1:2}
     ${tr("jour(s) selon la formule connue.","day(s), depending on the known formula.")}</p>
   <label><input type="checkbox" name="paid">
    ${tr("Les matériaux ont déjà été payés séparément","Materials were already paid separately")}</label>
   <p>${tr("Si la carte native a déjà créé l’objet, annule ici.","Cancel here if the native card already created the item.")}</p>`,
  buttons:[{action:"start",label:tr("Démarrer le suivi","Start tracking"),default:true,
   callback:(_event,button)=>new FormData(button.form)},
   {action:"cancel",label:tr("Annuler","Cancel"),callback:()=>null}],rejectClose:false
 });
 if(!answer||answer==="close")return;
 const prep=Number(answer.get("prep"));
 if(!Number.isInteger(prep)||prep<0||prep>30)throw Error(tr("Durée de préparation invalide.","Invalid setup time."));
 await startProject(message,craft,prep,answer.has("paid"));
}

Hooks.on("renderChatMessageHTML",(message,root)=>{
 if(!enabled()||message.isContentVisible===false)return;
 const node=root.querySelector(".pf2e[data-item-uuid][data-crafting-quantity]");
 if(!node?.querySelector('[data-action="pay-crafting-costs"]'))return;
 const tracked=message.getFlag(ID,"tracked")||projects().some(m=>data(m).source===message.id);
 if(tracked){
  for(const button of node.querySelectorAll('[data-action="pay-crafting-costs"]')){
   button.disabled=true;
   button.title=tr("Paiement géré par le projet Crafting QOL.","Payment is handled by the Crafting QOL project.");
  }
 }
 if(node.querySelector("[data-cq-start]")||(!chief()&&!tracked))return;
 const button=document.createElement("button");
 button.type="button";
 button.dataset.cqStart="";
 button.textContent=tracked?tr("Voir les projets","View projects"):tr("Suivre ce projet","Track this project");
 button.addEventListener("click",event=>{
  event.preventDefault();
  event.stopPropagation();
  if(tracked)showProjects();
  else void run(()=>addProject(message,node));
 });
 node.append(button);
});

let dashboard;
const btn=(task,label,id="",disabled=false)=>`<button type="button" data-task="${task}" data-project="${esc(id)}" ${disabled?"disabled":""}>${label}</button>`;
function draw(dialog){
 const editable=chief();
 const held=pendingBatch();
 const chosen=new Set([...dialog.querySelectorAll("input[data-pick]:checked")].map(input=>input.value));
 const days=dialog.querySelector("[name=days]")?.value??"1";
 const clock=dialog.querySelector("[name=clock]")?.checked??true;
 const entries=projects().filter(message=>message.isContentVisible!==false).reverse();
 dialog.innerHTML=`<header><h2>${tr("Projets d’artisanat","Crafting projects")}</h2>
 ${btn("close","×")}</header>
 <div class="cq-body">${entries.map(message=>{
  const p=data(message);
  return `<section class="cq-project">
   <strong>${esc(p.actorName)} · ${esc(p.quantity)} × ${esc(p.itemName)}</strong>
   <p>${esc(details(p))}</p>
   ${p.stage==="complete"?tr("Terminé","Completed"):p.stage==="cancelled"?tr("Abandonné","Abandoned"):""}
   ${editable&&p.stage==="active"?`<label><input type="checkbox" data-pick value="${esc(message.id)}"
    ${chosen.has(message.id)?"checked":""} ${held?"disabled":""}>${tr("Travailler sur ce projet","Work on this project")}</label>
    ${btn("finish",tr("Payer et recevoir","Pay and receive"),message.id,held||p.prep>0)}
    ${btn("discard",tr("Abandonner","Abandon"),message.id,held)}`:""}
   ${editable&&p.stage==="deposit"?btn("deposit",tr("Payer les matériaux","Pay for materials"),message.id,held):""}
   ${editable&&["paying","delivery"].includes(p.stage)?btn("finish",tr("Reprendre la livraison","Resume delivery"),message.id,held):""}
  </section>`;
 }).join("")||`<p>${tr("Aucun projet. Le MJ peut en créer un depuis une carte de fabrication réussie.","No projects. The GM can start one from a successful Craft card.")}</p>`}</div>
 ${editable?`<footer><label>${tr("Jours travaillés","Days worked")}
  <input type="number" name="days" min="1" max="365" value="${esc(days)}" ${held?"disabled":""}></label>
  <label><input type="checkbox" name="clock" ${clock?"checked":""} ${held?"disabled":""}>
   ${tr("Avancer l’horloge du monde","Advance the world clock")}</label>
  ${btn("progress",held?tr("Reprendre l’avancement","Resume progress"):tr("Comptabiliser les jours","Record days"))}</footer>`:""}`;
}

function showProjects(){
 if(dashboard?.isConnected){draw(dashboard);return}
 const dialog=document.createElement("dialog");
 dialog.className="cq-dashboard";
 dialog.setAttribute("aria-label",tr("Projets d’artisanat","Crafting projects"));
 dashboard=dialog;
 document.body.append(dialog);
 draw(dialog);
 dialog.onclose=()=>{dialog.remove();dashboard=null};
 dialog.onclick=event=>{
  const button=event.target.closest("[data-task]");
  if(!button||button.disabled||dialog.dataset.working)return;
  const task=button.dataset.task;
  if(task==="close"){dialog.close();return}
  if(!chief())return;
  const ids=[...dialog.querySelectorAll("input[data-pick]:checked")].map(n=>n.value);
  const days=dialog.querySelector("[name=days]")?.valueAsNumber;
  const clock=dialog.querySelector("[name=clock]")?.checked;
  const message=game.messages.get(button.dataset.project);
  dialog.dataset.working="true";
  void run(async()=>{
   const project=data(message);
   if(task==="progress")return progress(ids,days,clock);
   if(!project||pendingBatch())return;
   if(task==="finish"&&project.stage==="active"&&!await confirm(tr("Terminer le projet","Finish project"),
    tr("Payer le solde et ajouter l’objet à l’inventaire · ","Pay the balance and add the item to inventory · ")+money(balance(project)),
    tr("Terminer","Finish")))return;
   if(task==="discard"){
    if(await confirm(tr("Abandonner le projet","Abandon project"),
     tr("Les matériaux payés restent dépensés.","Paid materials remain spent."),tr("Abandonner","Abandon")))
     return discardProject(message);
    return;
   }
   return settle(message,task);
  }).finally(()=>{
   delete dialog.dataset.working;
   if(dialog.isConnected)draw(dialog);
  });
 };
 dialog.show();
}

Hooks.on("updateChatMessage",message=>{
 if(data(message)&&dashboard?.isConnected&&!dashboard.dataset.working)draw(dashboard);
});
Hooks.on("createChatMessage",message=>{
 if(data(message)&&dashboard?.isConnected&&!dashboard.dataset.working)draw(dashboard);
});

Hooks.on("getSceneControlButtons",controls=>{
 if(!enabled()||!controls.tokens?.tools)return;
 controls.tokens.tools.craftingQol={name:"craftingQol",title:tr("Crafting QOL · Projets","Crafting QOL · Projects"),
  icon:"fa-solid fa-hammer",button:true,order:Object.keys(controls.tokens.tools).length+10,onChange:showProjects};
});

Hooks.once("ready",()=>{
 if(enabled())game.modules.get(ID).api={open:showProjects,progressMixed:(...args)=>run(()=>progressMixed(...args)),batchProjects,pendingBatch};
});
