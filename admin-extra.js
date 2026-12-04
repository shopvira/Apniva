(function(){
const defs={categories:["categories","name,parent"],coupons:["coupons","code,type,value,minOrder,expires"],returns:["returns","orderId,reason,amount"],payments:["payments","orderId,sellerUid,amount,type,status"],banners:["banners","title,subtitle,imageUrl,link,active"],reviews:["reviews",""],shipping:["settings","deliveryFee,freeAbove,deliveryEstimate,paymentModes"],staff:["users",""]};
const e=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"₹"+Number(v||0).toLocaleString("en-IN");
async function admin(){const u=auth.currentUser;if(!u)return false;const d=await db.collection("users").doc(u.uid).get();return d.exists&&d.data().role==="admin";}
window.adminView=async function(v,b){
 document.querySelectorAll(".admin-link").forEach(x=>x.classList.remove("selected"));if(b)b.classList.add("selected");
 const home=document.getElementById("adminAccess"),box=document.getElementById("adminExtra");
 const titles={overview:"Dashboard overview",orders:"Orders",products:"Products",customers:"Customers",sellers:"Seller approvals",categories:"Categories",coupons:"Coupons & Offers",returns:"Returns & Refunds",payments:"Payments & Payouts",banners:"Homepage Banners",reviews:"Reviews",shipping:"Shipping",staff:"Admin & Staff",reports:"Reports"};
 document.getElementById("adminPageTitle").textContent=titles[v]||"Dashboard";
 home.classList.toggle("hide",v!=="overview");box.classList.toggle("hide",v==="overview");
 if(v==="overview"){renderAdmin();return;}
 if(!await admin()){home.classList.add("hide");box.classList.remove("hide");box.innerHTML="<div class='admin-card empty'>यह Admin क्षेत्र केवल Admin अकाउंट के लिए है। कृपया Customer Shopping जारी रखें।</div>";return;}
 if(["products","customers","sellers"].includes(v)){if(v==="products")renderAdminProducts();if(v==="customers")renderAdminCustomers();if(v==="sellers")renderAdminSellerApplications();return;}
 if(v==="orders"){await ordersView(box);return;}
 if(v==="returns"){await returnsView(box);return;}
 if(v==="payments"){await paymentsView(box);return;}
 if(v==="reports"){await reportsView(box);return;}
 const def=defs[v],keys=def[1]?def[1].split(",").filter(Boolean):[];let docs=[];
 if(v==="shipping"){const d=await db.collection("settings").doc("shipping").get();docs=d.exists?[{id:"shipping",...d.data()}]:[];}
 else if(v==="staff"){const q=await db.collection("users").get();docs=q.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.role==="admin"||x.role==="staff");}
 else{const q=await db.collection(def[0]).get();docs=q.docs.map(d=>({id:d.id,...d.data()}));}
 if(v==="shipping"){
  const cfg=docs[0]||{};
  box.innerHTML="<div class='admin-card'><h3>🚚 Delivery / Shipping Settings</h3><p class='admin-note'>यहाँ तय करें कि ग्राहक से कितना Delivery Charge लिया जाएगा। बदलाव Firebase में सेव होंगे।</p><div class='panel'><label>डिलीवरी चार्ज (₹)</label><input id='svDeliveryFee' type='number' min='0' step='1' value='"+e(cfg.deliveryFee??0)+"' placeholder='जैसे 40'><label>कितने रुपये के ऑर्डर पर डिलीवरी फ्री होगी? (₹)</label><input id='svFreeAbove' type='number' min='0' step='1' value='"+e(cfg.freeAbove??0)+"' placeholder='0 = फ्री डिलीवरी नहीं'><label>डिलीवरी में अनुमानित समय</label><input id='svDeliveryEstimate' value='"+e(cfg.deliveryEstimate||"")+"' placeholder='जैसे 2-4 दिन'><button onclick='adminSaveShipping()'>डिलीवरी सेटिंग सेव करें</button></div><div class='admin-note'>मौजूदा सेटिंग: चार्ज ₹"+e(cfg.deliveryFee??0)+" · फ्री डिलीवरी सीमा ₹"+e(cfg.freeAbove??0)+"</div></div>";
  return;
 }
 const form=keys.map(k=>"<div><label>"+e(k)+"</label><input id='mod_"+k+"' placeholder='"+e(k)+"'></div>").join("");
 const rows=docs.map(d=>"<div class='orderline'><div class='grow'><b>"+e(d.title||d.name||d.code||d.orderId||d.email||d.id)+"</b><div class='muted'>"+e(JSON.stringify(d).slice(0,180))+"</div></div>"+(v==="shipping"?"":"<button class='smallbtn' onclick=\"adminDelete('"+v+"','"+d.id+"')\">Delete</button>")+"</div>").join("");
 let extra=v==="staff"?"<div class='panel'><label>Registered user email to make Admin</label><input id='staffEmail'><button onclick='adminPromote()'>Add Admin</button></div>":"";
 if(v==="reviews")extra="<p class='admin-note'>Customer reviews saved in Firestore appear here.</p>";
 box.innerHTML="<div class='admin-card'><h3>"+titles[v]+"</h3>"+extra+(keys.length?"<div class='panel'><div class='formgrid'>"+form+"</div><button onclick=\"adminSave('"+v+"')\">Save</button></div>":"")+"<div class='panel'>"+(rows||"<div class='empty'>अभी कोई रिकॉर्ड नहीं है।</div>")+"</div></div>";
};
async function ordersView(box){
 const q=await db.collection("orders").orderBy("createdAt","desc").get().catch(()=>db.collection("orders").get());
 const docs=q.docs.map(d=>({...d.data(),_docId:d.id}));
 const cq=await db.collection("cancellations").orderBy("createdAt","desc").get().catch(()=>db.collection("cancellations").get());
 const requests=cq.docs.map(d=>({...d.data(),_docId:d.id}));
 const requestRows=requests.map(x=>"<div class='orderline'><div class='grow'><b>Order: "+e(x.orderId)+"</b><div class='muted'>Customer UID: "+e(x.uid)+" · कारण: "+e(x.reason)+"</div><div class='muted'>स्थिति: "+e(x.status||"requested")+"</div></div>"+(x.status==="requested"?"<button class='smallbtn' onclick=\"adminCancellationDecision('"+x._docId+"','approved')\">Approve</button><button class='smallbtn secondary' onclick=\"adminCancellationDecision('"+x._docId+"','rejected')\">Reject</button>":"")+"</div>").join("");
 box.innerHTML="<div class='admin-card'><div class='admin-card-head'><h3>Order Management</h3><b>"+docs.length+" Orders</b></div><h3>Cancellation Requests ("+requests.filter(x=>x.status==="requested").length+" Pending)</h3>"+(requestRows||"<div class='empty'>कोई Cancellation request नहीं है।</div>")+"<hr><h3>All Orders</h3>"+(docs.map(o=>"<div class='orderline'><div class='grow'><b>"+e(o.id||o._docId)+" · "+e(o.name||"Customer")+"</b><div class='muted'>"+e(o.phone)+" · "+e(o.address)+"</div><div class='muted'>"+(o.items||[]).map(i=>e(i.name)+" × "+e(i.qty)).join(", ")+"</div><div class='muted'>Payment: "+e(o.payment||"—")+" · "+e(o.paymentStatus||"unpaid")+" · Cancellation: "+e(o.cancellationStatus||"none")+"</div></div><div><div class=\'muted\'>सामान: "+money(o.subtotal||o.total||0)+" · डिलीवरी: "+money(o.deliveryCharge??o.deliveryFee??0)+"</div><b>"+money(o.total)+"</b><select onchange=\"adminOrderStatus('"+o._docId+"',this.value)\">"+["नया ऑर्डर","स्वीकार किया","पैक किया","डिलीवरी में","पूरा हुआ","रद्द"].map(x=>"<option "+(o.status===x?"selected":"")+">"+x+"</option>").join("")+"</select><button class='smallbtn secondary' onclick=\"adminOrderPayment('"+o._docId+"')\">Payment status</button></div></div>").join("")||"<div class='empty'>अभी कोई Order नहीं है।</div>")+"</div>";
}

async function returnsView(box){
 const q=await db.collection("returns").orderBy("createdAt","desc").get().catch(()=>db.collection("returns").get());
 const docs=q.docs.map(d=>({...d.data(),_docId:d.id}));
 box.innerHTML="<div class='admin-card'><h3>Return / Refund Requests ("+docs.length+")</h3>"+(docs.map(r=>"<div class='orderline'><div class='grow'><b>Order: "+e(r.orderId)+"</b><div class='muted'>"+e(r.reason)+" · "+money(r.amount)+"</div><div class='muted'>Customer: "+e(r.uid)+" · Status: "+e(r.status||"requested")+"</div></div><div><button class='smallbtn' onclick=\"adminReturnDecision('"+r._docId+"','approved')\">Approve</button><button class='smallbtn secondary' onclick=\"adminReturnDecision('"+r._docId+"','rejected')\">Reject</button></div></div>").join("")||"<div class='empty'>अभी कोई Return request नहीं है।</div>")+"</div>";
}
window.adminReturnDecision=async function(id,status){
 if(!await admin())return alert("Admin only");
 if(!["approved","rejected"].includes(status))return;
 try{
  const ref=db.collection("returns").doc(id),snap=await ref.get();if(!snap.exists)return alert("Return request नहीं मिली।");
  const request=snap.data();if(request.status!=="requested")return alert("इस Return request पर पहले ही निर्णय हो चुका है।");
  const batch=db.batch();batch.update(ref,{status,reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:auth.currentUser.uid});
  const orderId=request.orderDocId||request.orderId;
  if(orderId){const orderRef=db.collection("orders").doc(orderId),orderSnap=await orderRef.get();if(orderSnap.exists&&orderSnap.data().uid===request.uid)batch.update(orderRef,{returnStatus:status,statusUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});}
  await batch.commit();alert(status==="approved"?"Return request मंजूर कर दी गई।":"Return request अस्वीकार कर दी गई।");adminView("returns");
 }catch(err){alert("Return निर्णय सेव नहीं हुआ: "+err.message);}
};
async function paymentsView(box){
 const q=await db.collection("payments").orderBy("createdAt","desc").get().catch(()=>db.collection("payments").get());
 const docs=q.docs.map(d=>({...d.data(),_docId:d.id}));
 box.innerHTML="<div class='admin-card'><div class='admin-card-head'><h3>Seller Payouts</h3><button onclick='adminGeneratePayouts()'>Generate due payouts</button></div><p class='admin-note'>यहाँ payout record बनेगा; बैंक/UPI में वास्तविक पैसा भेजना अलग से करना होगा।</p>"+(docs.map(p=>"<div class='orderline'><div class='grow'><b>"+e(p.sellerName||p.sellerUid)+"</b><div class='muted'>Order: "+e(p.orderId)+" · "+money(p.amount)+" · "+e(p.method||"Manual")+"</div><div class='muted'>Status: "+e(p.status||"pending")+"</div></div>"+(p.status==="paid"?"<span class='pill'>Paid</span>":"<button class='smallbtn' onclick=\"adminMarkPaid('"+p._docId+"')\">Mark paid</button>")+"</div>").join("")||"<div class='empty'>अभी कोई Payout record नहीं है।</div>")+"</div>";
}
window.adminGeneratePayouts=async function(){
 if(!await admin())return alert("Admin only");
 const q=await db.collection("orders").where("status","==","पूरा हुआ").get();let made=0;
 for(const d of q.docs){const o=d.data();for(const sellerUid of (o.sellerUids||[])){
  const id=d.id+"_"+sellerUid,ref=db.collection("payments").doc(id),exists=await ref.get();if(exists.exists)continue;
  const lines=(o.items||[]).filter(i=>i.sellerUid===sellerUid),gross=lines.reduce((n,i)=>n+Number(i.price||0)*Number(i.qty||0),0),commission=Number(o.commission||gross*.05),share=Number((gross-commission).toFixed(2));
  await ref.set({orderId:d.id,sellerUid,sellerName:lines[0]?.seller||"Seller",gross,commission,amount:share,type:"seller_payout",status:"pending",method:"Manual",createdAt:firebase.firestore.FieldValue.serverTimestamp()});made++;
 }}
 alert(made+" नए payout records बने।");adminView("payments");
};
window.adminMarkPaid=async function(id){if(!await admin())return;if(!confirm("क्या payout वास्तव में भेज दिया गया है? तभी Paid करें।"))return;await db.collection("payments").doc(id).update({status:"paid",paidAt:firebase.firestore.FieldValue.serverTimestamp()});adminView("payments");};
window.adminOrderStatus=async function(id,status){
 if(!await admin())return alert("Admin only");
 const allowed=["नया ऑर्डर","स्वीकार किया","पैक किया","डिलीवरी में","पूरा हुआ","रद्द"];
 if(!allowed.includes(status))return alert("गलत Order Status");
 try{
  const ref=db.collection("orders").doc(id),snap=await ref.get();
  if(!snap.exists)return alert("Order नहीं मिला।");
  const old=snap.data().status||"नया ऑर्डर";
  if(old==="रद्द"&&status!=="रद्द")return alert("रद्द ऑर्डर का Status दोबारा नहीं बदला जा सकता।");
  if(old===status)return;
  await ref.update({status,statusUpdatedAt:firebase.firestore.FieldValue.serverTimestamp(),statusHistory:firebase.firestore.FieldValue.arrayUnion({status,at:new Date().toISOString(),by:auth.currentUser.uid})});
  adminView("orders");
 }catch(err){alert("Order Status अपडेट नहीं हुआ: "+err.message);}
};
window.adminCancellationDecision=async function(id,status){
 if(!await admin())return alert("Admin only");
 if(!["approved","rejected"].includes(status))return;
 const ref=db.collection("cancellations").doc(id),snap=await ref.get();if(!snap.exists||snap.data().status!=="requested")return alert("यह अनुरोध पहले ही अपडेट हो चुका है।");
 const request=snap.data(),orderRef=db.collection("orders").doc(request.orderDocId),orderSnap=await orderRef.get();
 if(!orderSnap.exists)return alert("संबंधित Order नहीं मिला।");
 const batch=db.batch();
 batch.update(ref,{status,reviewedAt:firebase.firestore.FieldValue.serverTimestamp()});
 batch.update(orderRef,{cancellationStatus:status,...(status==="approved"?{status:"रद्द"}:{}),statusUpdatedAt:firebase.firestore.FieldValue.serverTimestamp()});
 await batch.commit();alert(status==="approved"?"Cancellation approve कर दिया गया।":"Cancellation request reject कर दी गई।");adminView("orders");
};
window.adminOrderPayment=async function(id){if(!await admin())return;const v=prompt("Payment status लिखें: unpaid / paid / refunded","paid");if(!v)return;if(!["unpaid","paid","refunded"].includes(v))return alert("गलत status");await db.collection("orders").doc(id).update({paymentStatus:v});adminView("orders");};
window.adminReturnDecision=async function(id,status){if(!await admin())return;const r=await db.collection("returns").doc(id).get();if(!r.exists)return;await r.ref.update({status,reviewedAt:firebase.firestore.FieldValue.serverTimestamp()});if(status==="approved")await db.collection("orders").doc(r.data().orderId).update({returnStatus:"approved"});adminView("returns");};
async function reportsView(box){const q=await db.collection("orders").get(),a=q.docs.map(d=>d.data()),gross=a.reduce((n,o)=>n+Number(o.total||0),0),paid=a.filter(o=>o.paymentStatus==="paid").reduce((n,o)=>n+Number(o.total||0),0),commission=a.reduce((n,o)=>n+Number(o.commission||0),0);box.innerHTML="<div class='admin-card'><h3>Sales & Payment Reports</h3><div class='admin-metrics'><article class='admin-metric'><small>Orders</small><b>"+a.length+"</b></article><article class='admin-metric'><small>Gross Sales</small><b>"+money(gross)+"</b></article><article class='admin-metric'><small>Paid Online / Collected</small><b>"+money(paid)+"</b></article><article class='admin-metric'><small>Commission</small><b>"+money(commission)+"</b></article></div><button onclick='adminExportOrders()'>Export Orders CSV</button></div>";}
window.adminSaveShipping=async function(){
 const fee=Number(document.getElementById("svDeliveryFee").value),free=Number(document.getElementById("svFreeAbove").value),estimate=document.getElementById("svDeliveryEstimate").value.trim();
 if(!Number.isFinite(fee)||fee<0||!Number.isFinite(free)||free<0){alert("कृपया सही डिलीवरी चार्ज और फ्री डिलीवरी सीमा भरें।");return;}
 try{await db.collection("settings").doc("shipping").set({deliveryFee:fee,freeAbove:free,deliveryEstimate:estimate,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});alert("डिलीवरी सेटिंग सेव हो गई।");adminView("shipping");}
 catch(err){alert("सेटिंग सेव नहीं हुई: "+err.message);}
};
window.adminSave=async function(v){const d=defs[v],keys=d[1].split(",").filter(Boolean),data={createdAt:firebase.firestore.FieldValue.serverTimestamp()};keys.forEach(k=>{const el=document.getElementById("mod_"+k);if(el)data[k]=el.value.trim();});if(v==="shipping")await db.collection("settings").doc("shipping").set(data,{merge:true});else await db.collection(d[0]).add(data);alert("Firebase में सेव हो गया।");adminView(v);};
window.adminDelete=async function(v,id){if(!confirm("रिकॉर्ड हटाएँ?"))return;await db.collection(defs[v][0]).doc(id).delete();adminView(v);};
window.adminPromote=async function(){const email=document.getElementById("staffEmail").value.trim(),q=await db.collection("users").where("email","==",email).limit(1).get();if(q.empty)return alert("Registered user नहीं मिला।");await q.docs[0].ref.update({role:"admin"});alert("Admin role दिया गया।");adminView("staff");};
window.adminExportOrders=async function(){const q=await db.collection("orders").get(),rows=[["Order","Customer","Phone","Amount","Payment","Payment Status","Order Status"],...q.docs.map(d=>{const o=d.data();return[o.id||d.id,o.name,o.phone,o.total,o.payment,o.paymentStatus,o.status];})],csv=rows.map(r=>r.map(x=>'"'+String(x??"").replace(/"/g,'""')+'"').join(",")).join("\n"),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="shopvira-orders.csv";a.click();URL.revokeObjectURL(a.href);};
})();