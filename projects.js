import {balance,worked,copperCoins,dailyReduction} from "./rules.js";

export const ID="crafting-qol";
export const tr=(fr,en)=>game.i18n?.lang?.startsWith("fr")?fr:en;
export const esc=value=>String(value??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
export const chief=()=>game.user.isGM && game.users.activeGM?.id===game.user.id;
export const data=message=>message?.author?.isGM?message.getFlag(ID,"project"):null;
export const projects=()=>game.messages.filter(message=>data(message));
export const money=value=>new game.pf2e.Coins(copperCoins(value)).toString();

function requireGM(){
 if(!chief())throw Error(tr("Le MJ actif doit gérer les projets.","The active GM must manage projects."));
}

const statusText=project=>({
 deposit:tr("Matériaux à payer","Materials unpaid"),
 active:tr("En cours","In progress"),
 paying:tr("Paiement du solde en cours","Balance payment pending"),
 delivery:tr("Livraison en cours","Delivery pending"),
 complete:tr("Terminé","Completed"),
 cancelled:tr("Abandonné","Abandoned")
})[project.stage];

export function details(project) {
 return [
  tr("Préparation restante ","Setup days left ")+project.prep,
  tr("Jours supplémentaires ","Additional days ")+project.workDays,
  tr("Matériaux ","Materials ")+money(project.deposit),
  tr("Réduction par jour ","Reduction per day ")+money(project.rate),
  tr("Solde ","Balance ")+money(balance(project))
 ].join(" · ");
}

function card(project) {
 return `<section class="cq-receipt"><strong>${esc(project.actorName)} · ${esc(project.quantity)} × ${esc(project.itemName)}</strong>
 <p>${esc(statusText(project))}</p><p>${esc(details(project))}</p></section>`;
}

export async function save(message,project) {
 if(!await message.update({[`flags.${ID}.project`]:project,content:card(project)}))
  throw Error(tr("Le projet n’a pas été enregistré.","The project could not be saved."));
}

let queue=Promise.resolve();
export function run(fn) {
 queue=queue.catch(()=>{}).then(async()=>{
  requireGM();
  return fn();
 }).catch(error=>{
  console.error(ID,error);
  ui.notifications.error("Crafting QOL · "+error.message);
 });
 return queue;
}

export async function readCraft(message,element=null) {
 const context=message.flags?.pf2e?.context;
 if(!context?.options?.includes("action:craft")||message.isContentVisible===false)return null;
 const degree=["criticalFailure","failure","success","criticalSuccess"].indexOf(context.outcome);
 const resolvedDegree=degree>=0?degree:message.rolls[0]?.options?.degreeOfSuccess;
 if(![2,3].includes(resolvedDegree))return null;
 const node=element??new DOMParser().parseFromString(message.flavor??"","text/html").querySelector(".pf2e[data-item-uuid][data-crafting-quantity]");
 if(!node?.querySelector('[data-action="pay-crafting-costs"]')&&!message.getFlag(ID,"tracked"))return null;
 const actor=message.actor;
 if(!actor?.isOfType("character"))return null;
 const item=await fromUuid(node.dataset.itemUuid);
 const quantity=Number(node.dataset.craftingQuantity);
 if(!item?.isOfType("physical")||!Number.isSafeInteger(quantity)||quantity<1)return null;
 const skillStat=context.options.find(option=>option.startsWith("check:statistic:"))?.split(":").pop();
 const rank=actor.skills[skillStat]?.rank??actor.skills.crafting?.rank;
 const price=game.pf2e.Coins.fromPrice(item.price,quantity);
 if(!Number.isSafeInteger(price.copperValue)||price.copperValue<0)return null;
 return {actor,item,quantity,price:price.copperValue,deposit:price.scale(0.5).copperValue,
  rate:dailyReduction(actor.level,rank,resolvedDegree)};
}

export async function startProject(message,craft,prep,alreadyPaid) {
 requireGM();
 if(projects().some(m=>data(m).source===message.id)||message.getFlag(ID,"tracked"))return;
 const {actor,item,quantity,price,deposit,rate}=craft;
 if(item.type==="consumable"&&["wand","scroll"].includes(item.category)&&!item.system.spell)
  throw Error(tr("Cette recette demande de choisir un sort. Termine-la depuis la carte PF2e.","This recipe requires selecting a spell. Complete it from the PF2e card."));
 if(!alreadyPaid&&actor.inventory.coins.copperValue<deposit)
  throw Error(tr("Le personnage n’a pas assez de pièces pour les matériaux.","The character cannot afford the materials."));
 const itemSource=item.toObject(true);
 delete itemSource._id;
 itemSource.system.quantity=quantity;
 const project={stage:alreadyPaid||!deposit?"active":"deposit",source:message.id,
  actor:actor.uuid,actorName:actor.name,itemName:item.name,itemSource,quantity,price,deposit,rate,prep,workDays:0};
 const whisper=game.users.filter(user=>user.isGM||actor.testUserPermission(user,"OWNER")).map(user=>user.id);
 const created=await CONFIG.ChatMessage.documentClass.create({speaker:{alias:"Crafting QOL"},
  whisper,content:card(project),flags:{[ID]:{project}}});
 if(!created)throw Error(tr("La carte du projet n’a pas été créée.","The project card could not be created."));
 await message.setFlag(ID,"tracked",created.id);
 if(project.stage==="deposit")await settle(created,"deposit");
}

async function actorFor(project) {
 const actor=await fromUuid(project.actor);
 if(!actor?.isOfType("character")||!actor.isOwner)throw Error(tr("Personnage indisponible.","Character unavailable."));
 return actor;
}

async function withdraw(message,project,actor,amount,nextStage) {
 if(!amount){
  const updated={...project,stage:nextStage};
  await save(message,updated);
  return updated;
 }
 const current=actor.inventory.coins.copperValue;
 const payment=project.payment??{before:current,amount};
 if(!project.payment){
  if(current<amount)throw Error(tr("Fonds insuffisants.","Insufficient funds."));
  project={...project,payment};
  await save(message,project);
 }
 if(current===payment.before){
  if(!await actor.inventory.removeCoins(new game.pf2e.Coins(copperCoins(payment.amount))))
   throw Error(tr("Le paiement a échoué.","Payment failed."));
 }else if(current!==payment.before-payment.amount){
  throw Error(tr("Le portefeuille a changé pendant le paiement. Vérifie le relevé avant de reprendre.",
   "The wallet changed during payment. Check its records before resuming."));
 }
 const updated={...project,stage:nextStage,payment:null};
 await save(message,updated);
 return updated;
}

export async function settle(message,action) {
 requireGM();
 let project=data(message);
 if(!project)return;
 const actor=await actorFor(project);
 if(action==="deposit"&&project.stage==="deposit")
  return withdraw(message,project,actor,project.deposit,"active");
 if(action!=="finish")return;
 if(project.stage==="active"){
  if(project.prep)throw Error(tr("La préparation n’est pas terminée.","Setup time is still required."));
  if(actor.inventory.coins.copperValue<balance(project))throw Error(tr("Fonds insuffisants.","Insufficient funds."));
  project={...project,stage:"paying",itemId:foundry.utils.randomID()};
  await save(message,project);
 }
 if(project.stage==="paying")project=await withdraw(message,project,actor,balance(project),"delivery");
 if(project.stage!=="delivery")return;
 const existing=actor.items.get(project.itemId);
 if(existing&&existing.getFlag(ID,"project")!==message.id)throw Error(tr("Identifiant d’objet déjà utilisé.","The item ID is already in use."));
 if(!existing){
  const item=structuredClone(project.itemSource);
  item._id=project.itemId;
  item.flags={...item.flags,[ID]:{project:message.id}};
  const delivered=await actor.createEmbeddedDocuments("Item",[item],{keepId:true});
  if(!delivered?.length)throw Error(tr("Livraison interrompue. Reprends le projet.","Delivery interrupted. Resume the project."));
 }
 await save(message,{...project,stage:"complete"});
}

export async function discardProject(message){
 requireGM();
 const project=data(message);
 if(project?.stage==="active")await save(message,{...project,stage:"cancelled"});
}

const journal=()=>game.settings.get(ID,"pendingBatch");
const storeBatch=batch=>game.settings.set(ID,"pendingBatch",batch);
export const pendingBatch=()=>!!journal()?.id;

export const batchProjects=()=>projects().filter(m=>data(m).stage==="active").map(m=>({id:m.id,...data(m)}));
const downtime=()=>game.modules?.get("qol-mj")?.api?.downtime;

export async function progress(ids,days,tickClock) {
 return progressMixed(ids,[],days*24,tickClock);
}

export async function progressMixed(ids=[],extraIds=[],hours,tickClock) {
 requireGM();
 let batch=journal();
 if(!batch?.id){
  if(!Number.isInteger(hours)||hours<1||hours>8760||(!ids.length&&!extraIds.length)||(ids.length&&hours%24!==0))
   throw Error(tr("Sélectionne des projets et saisis une durée valide. L’artisanat utilise des jours entiers (24 h).",
    "Select projects and enter a valid duration. Crafting uses full 24-hour days."));
  const selected=[...new Set(ids)].map(id=>game.messages.get(id)).map(data)
   .concat([...new Set(extraIds)].map(id=>downtime()?.read(id)));
  if(selected.some(project=>project?.stage!=="active")||new Set(selected.map(p=>p.actor)).size!==selected.length)
   throw Error(tr("Sélectionne au plus un projet actif par personnage.","Select at most one active project per character."));
  if(tickClock&&game.combats?.some(combat=>combat.started))
   throw Error(tr("Termine le combat pour avancer l’horloge.","End combat before advancing world time."));
  batch={id:foundry.utils.randomID(),ids:[...new Set(ids)],extraIds:[...new Set(extraIds)],days:hours/24,hours,
   before:game.time.worldTime,after:game.time.worldTime+(tickClock?hours*3600:0),clockApplied:false};
  await storeBatch(batch);
 }
 if(!batch.clockApplied){
  if(batch.after!==batch.before){
   const time=game.time.worldTime;
   if(time===batch.before){
    await game.time.advance(batch.after-batch.before);
    if(game.time.worldTime!==batch.after)throw Error(tr("L’horloge n’a pas atteint la date attendue.","World time did not reach the expected value."));
   }else if(time!==batch.after)throw Error(tr("L’horloge a changé pendant l’opération. Vérifie sa valeur avant de reprendre.",
    "World time changed during the operation. Check the clock before resuming."));
  }
  batch={...batch,clockApplied:true};
  await storeBatch(batch);
 }
 for(const id of batch.ids){
  const message=game.messages.get(id);
  const project=data(message);
  if(!project)throw Error(tr("Une carte de projet a disparu.","A project card is missing."));
  if(project.lastBatch!==batch.id)await save(message,worked(project,batch.days,batch.id));
 }
 for(const id of batch.extraIds??[]){
  if(!downtime())throw Error(tr("Active QOL MJ pour reprendre l’activité.","Enable QOL MJ to resume this activity."));
  await downtime().credit(id,batch.hours,batch.id);
 }
 await storeBatch({});
}
