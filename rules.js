// PF2e Earn Income table, in copper pieces for trained through legendary.
const earnings = [
 [5], [20], [30], [50], [70,80], [90,100], [150,200], [200,250], [250,300],
 [300,400], [400,500,600], [500,600,800], [600,800,1000], [700,1000,1500],
 [800,1500,2000], [1000,2000,2800], [1300,2500,3600,4000],
 [1500,3000,4500,5500], [2000,4500,7000,9000], [3000,6000,10000,13000],
 [4000,7500,15000,20000], [5000,9000,17500,30000]
];

export function dailyReduction(level,rank,degree) {
 if(!Number.isInteger(rank)||rank<1||rank>4||![2,3].includes(degree))return 0;
 const row=earnings[Math.min(20,Math.max(0,Math.floor(level)))+(degree===3?1:0)];
 return row?.[Math.min(row.length-1,rank-1)]??0;
}

export function balance(project) {
 return Math.max(0,project.price-project.deposit-project.workDays*project.rate);
}

export function worked(project,days,id) {
 if(project.lastBatch===id)return project;
 const prep=Math.min(project.prep,days);
 return {...project,prep:project.prep-prep,workDays:project.workDays+days-prep,lastBatch:id};
}

export function copperCoins(amount) {
 return {pp:Math.floor(amount/1000),gp:Math.floor(amount%1000/100),sp:Math.floor(amount%100/10),cp:amount%10};
}
