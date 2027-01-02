"use strict";
/* Solar panel tilt. Rules shown side by side because they disagree:
   Landau year-round = 0.76*|lat|+3.1 (0.87*|lat| below 25 deg),
   annual rule = 0.87*|lat|, classic = |lat|.
   Seasonal: winter |lat|+15, summer |lat|-15 (practical minimum 10 deg
   so rain washes the glass). Roof pitch deg = atan(rise/12).
   Flush-mount gap loss approx = 1-cos(gap) (noon geometry, labelled).
   Tilt-leg extra height = panel length x sin(target - roof). */
function tiltCalc(input){
  var lat=Number(input.latitude), rise=Number(input.roofRise);
  var len=Number(input.panelLength), goal=String(input.goal||"year");
  if(!(lat>=-66&&lat<=66))return null;
  if(!(rise>=0&&rise<=24))return null;
  if(!(len>0&&len<=20))return null;
  var a=Math.abs(lat);
  var landau=a<25?a*0.87:a*0.76+3.1;
  var annual=a*0.87, classic=a;
  var winter=Math.min(75,a+15), summer=Math.max(0,a-15);
  var summerPractical=Math.max(10,summer);
  var target=goal==="winter"?winter:goal==="summer"?summerPractical:(landau+annual)/2;
  target=Math.max(10,Math.min(75,target));
  var roofDeg=Math.atan(rise/12)*180/Math.PI;
  var gap=target-roofDeg;
  var loss=1-Math.cos(Math.abs(gap)*Math.PI/180);
  var leg=len*Math.sin(gap*Math.PI/180);
  var months=[];
  var mid=[15,46,74,105,135,166,196,227,258,288,319,349];
  for(var i=0;i<12;i++){
    var decl=23.44*Math.sin(2*Math.PI/365*(284+mid[i]));
    var t=lat>=0?a-decl:a+decl;
    months.push(Math.max(0,Math.min(75,t)));
  }
  return {lat:lat,absLat:a,landau:landau,annual:annual,classic:classic,
    winter:winter,summer:summer,summerPractical:summerPractical,target:target,
    roofDeg:roofDeg,gap:gap,loss:loss,leg:leg,months:months,
    facing:lat>=0?"true south (180°)":"true north (0°)"};
}
if(typeof module!=="undefined"&&module.exports){module.exports={tiltCalc:tiltCalc};}
if(typeof document!=="undefined"){
  function $(id){return document.getElementById(id);}
  function n1(x){return (Math.round(x*10)/10).toLocaleString("en-US");}
  var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function readHash(){
    if(!location.hash||location.hash.length<2)return;
    try{var p=new URLSearchParams(location.hash.slice(1));
      if(p.get("lat"))$("latitude").value=p.get("lat");
      if(p.get("goal"))$("goal").value=p.get("goal");
      if(p.get("rise"))$("roofRise").value=p.get("rise");
      if(p.get("len"))$("panelLength").value=p.get("len");
      if(p.get("unit"))$("lengthUnit").value=p.get("unit");
    }catch(e){}
  }
  function update(){
    var r=tiltCalc({latitude:$("latitude").value,goal:$("goal").value,
      roofRise:$("roofRise").value,panelLength:$("panelLength").value});
    var unit=$("lengthUnit").value;
    if(!r){$("resultTilt").textContent="Enter valid values";
      $("resultSub").textContent="Latitude −66 to 66, roof rise 0 to 24 per 12, panel length above 0.";return;}
    $("resultTilt").textContent="Set about "+Math.round(r.target)+"° tilt";
    $("resultSub").textContent="facing "+r.facing+" · rules give "+n1(r.landau)+"–"+n1(r.annual)+"° year-round at "+n1(r.absLat)+"° latitude";
    $("ruleRange").textContent=n1(r.landau)+"° (Landau) · "+n1(r.annual)+"° (0.87×latitude) · "+n1(r.classic)+"° (classic = latitude)";
    $("seasonal").textContent="winter "+n1(r.winter)+"° · summer "+n1(r.summerPractical)+"° practical ("+n1(r.summer)+"° geometric)";
    $("roofDeg").textContent=n1(r.roofDeg)+"° — "+(Math.abs(r.gap)<=10?"flush mount is close enough for most roofs":
      Math.abs(r.gap)<=20?"flush mount works, tilt legs would recover a little":"far from target — consider tilt legs or another roof face");
    $("gapLoss").textContent=n1(Math.abs(r.gap))+"° gap · about "+n1(r.loss*100)+"% noon-geometry loss if mounted flush";
    $("legHeight").textContent=r.gap>0.5?("rear legs about "+n1(r.leg)+" "+unit+" taller than front legs to reach target from this roof"):
      r.gap<-0.5?("roof is steeper than target by "+n1(Math.abs(r.gap))+"° — flush is fine, no legs needed"):
      "roof already matches target — flush mount";
    $("monthly").textContent=MONTHS.map(function(m,i){return m+" "+Math.round(r.months[i])+"°";}).join(" · ");
  }
  document.addEventListener("DOMContentLoaded",function(){
    readHash();
    ["latitude","goal","roofRise","panelLength","lengthUnit"].forEach(function(id){
      $(id).addEventListener("input",update);$(id).addEventListener("change",update);});
    document.querySelectorAll("[data-lat]").forEach(function(b){
      b.addEventListener("click",function(){$("latitude").value=b.getAttribute("data-lat");update();});});
    var copy=$("copyLink");
    if(copy)copy.addEventListener("click",function(){
      var p=new URLSearchParams({lat:$("latitude").value,goal:$("goal").value,
        rise:$("roofRise").value,len:$("panelLength").value,unit:$("lengthUnit").value});
      var url=location.origin+location.pathname+"#"+p.toString();
      function done(){$("copyNote").textContent="Link copied — it opens with your numbers filled in.";}
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(done,function(){$("copyNote").textContent=url;});
      }else{$("copyNote").textContent=url;}
    });
    update();
  });
}
