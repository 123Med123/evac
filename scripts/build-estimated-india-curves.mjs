import { mkdir, writeFile } from 'node:fs/promises';
const out = new URL('../public/demo/', import.meta.url);
const imdHyderabad = 'https://mausamjournal.imd.gov.in/index.php/MAUSAM/article/view/6047';
const imdChennai = 'https://nwp.imd.gov.in/NWP-CHENNAI-RAINFALL-REPORT-2015.pdf';
const lbsnaaMumbai = 'https://www.lbsnaa.gov.in/lbsnaa_sub/upload/uploadfiles/files/CDM/Publication/Disaster%20Governance%20in%20India-%20Series%20-4.pdf';
const hyderabad = {
  event: '13–14 October 2020 Hyderabad flooding', source: imdHyderabad,
  startISO: '2020-10-13T00:00:00+05:30', minutes: 2880,
  anchors: [[0,0],[540,.04],[900,.24],[1140,.66],[1440,1],[1920,1],[2880,1]],
  notes: 'The IMD journal documents heavy rain on 13–14 October and an extreme event in Hyderabad on 13 October. Midnight is the display origin. The intermediate rise, the displayed time of the crest and the plateau are game-design assumptions. The two demo areas share the city-wide timing proxy.',
};
const scenarios = [
  ['hyderabad-hussainsagar', { ...hyderabad, label: 'Hussain Sagar / Tank Bund', center: { lat: 17.4193,lon: 78.4892 } }],
  ['hyderabad-musi', { ...hyderabad, label: 'Musi near Moosarambagh', center: { lat: 17.3804,lon: 78.5100 } }],
  ['chennai-velachery', {
    event: '1–2 December 2015 Chennai flooding', label: 'Velachery', center: { lat: 12.9776,lon: 80.2207 },
    source: imdChennai,startISO:'2015-12-01T00:00:00+05:30',minutes:2880,
    anchors:[[0,0],[600,.05],[1080,.30],[1440,.67],[2040,1],[2880,1]],
    notes:'IMD describes the heavy rainfall episode at the start of December and extremely heavy rainfall along parts of the coast. Midnight is the display origin. Rising levels and crest timing are game-design assumptions. This curve does not represent reservoir discharge or a Velachery gauge.',
  }],
  ['mumbai-mithi', {
    event:'26–27 July 2005 Mumbai flooding',label:'Mithi near Kurla',center:{lat:19.0660,lon:72.8684},
    source:lbsnaaMumbai,startISO:'2005-07-26T11:30:00+05:30',minutes:1260,
    anchors:[[0,0],[180,.18],[360,.82],[600,1],[1260,1]],
    notes:'The LBSNAA case study reports moderate rain from 11:30 and exceptionally heavy rain in the suburbs from 14:30 to 17:30. The first three anchors align with those reporting boundaries. The water levels, the displayed time of the crest and the plateau are game-design assumptions. Rainfall is a timing proxy only.',
  }],
];
await mkdir(out,{recursive:true});
for (const [town,scenario] of scenarios) {
  const {anchors,notes,label,center,...fields}=scenario;
  const points=Array.from({length:40},(_,index)=>{
    const minute=fields.minutes*index/39;
    const i=anchors.findIndex(([t])=>t>=minute);
    if(i<=0)return [0,0];
    const [a,x]=anchors[i-1];
    const [b,y]=anchors[i];
    return [Number(minute.toFixed(3)),Number((x+(y-x)*(minute-a)/(b-a)).toFixed(5))];
  });
  const curve={town,...fields,gauge:'None — regional rainfall timing proxy',notes:'ESTIMATED. '+notes,points};
  await writeFile(new URL(town+'.flood.json',out),JSON.stringify(curve,null,2)+'\n');
}
