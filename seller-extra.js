(function(){
 const money2=n=>"₹"+Number(n||0).toLocaleString("en-IN");
 const esc2=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const original=window.renderSeller;
 window.renderSeller=async function(){
  if(original)await original();
  const user=window.auth?.currentUser;if(!user)return;
  const profile=await db.collection("users").doc(user.uid).get();
  if(!profile.exists||profile.data().role!=="seller")return;
  const list=document.getElementById("sellerProducts");
  const snap=await db.collection("products").where("sellerUid","==",user.uid).get();
  const mine=snap.docs.map(d=>({...d.data(),_docId:d.id}));
  if(list)list.innerHTML=mine.map(p=>'<div class="cartline"><span style="font-size:24px">'+esc2(p.emoji||"🛍️")+'</span><div class="grow"><b>'+esc2(p.name)+'</b><div class="muted">'+esc2(p.cat)+' · Stock: '+Number(p.stock||0)+'</div></div><b>'+money2(p.price)+'</b><button class="smallbtn secondary" onclick="sellerEditProduct(\''+p._docId+'\')">Edit</button><button class="smallbtn" onclick="deleteSellerProduct(\''+p.id+'\')">हटाएँ</button></div>').join("")||'<div class="empty">अभी कोई Product प्रकाशित नहीं किया है।</div>';
  let box=document.getElementById("sellerOrders");
  if(!box){box=document.createElement("div");box.id="sellerOrders";box.className="panel";const section=document.createElement("div");section.className="sectionhead";section.innerHTML="<h2>आपके Orders और बिक्री</h2>";list?.parentElement?.after(section,box);}
  const ordersSnap=await db.collection("orders").where("sellerUids","array-contains",user.uid).get();
  const orders=ordersSnap.docs.map(d=>({...d.data(),_docId:d.id})).map(o=>({...o,sellerItems:(o.items||[]).filter(i=>i.sellerUid===user.uid)})).filter(o=>o.sellerItems.length);
  const sales=orders.reduce((n,o)=>n+o.sellerItems.reduce((m,i)=>m+Number(i.price||0)*Number(i.qty||0),0),0);\n  const payoutSnap=await db.collection("payments").where("sellerUid","==",user.uid).get();const payouts=payoutSnap.docs.map(d=>d.data());const payoutTotal=payouts.filter(p=>p.status==="paid").reduce((n,p)=>n+Number(p.amount||0),0);const pendingTotal=payouts.filter(p=>p.status!=="paid").reduce((n,p)=>n+Number(p.amount||0),0);
  box.innerHTML='<div class="admin-metrics"><article class="admin-metric"><small>Seller Orders</small><b>'+orders.length+'</b></article><article class="admin-metric"><small>आपकी बिक्री</small><b>'+money2(sales)+'</b></article><article class="admin-metric"><small>Products</small><b>'+mine.length+'</b></article><article class="admin-metric"><small>Paid Payout</small><b>'+money2(payoutTotal)+'</b></article><article class="admin-metric"><small>Pending Payout</small><b>'+money2(pendingTotal)+'</b></article></div>'+orders.map(o=>'<div class="orderline"><div class="grow"><b>'+esc2(o.id||o._docId)+'</b><div class="muted">'+esc2(o.name)+' · '+esc2(o.phone)+'</div><div class="muted">'+o.sellerItems.map(i=>esc2(i.name)+' × '+Number(i.qty)).join(", ")+'</div><div class="muted">'+esc2(o.address)+'</div></div><div><b>'+money2(o.sellerItems.reduce((n,i)=>n+Number(i.price||0)*Number(i.qty||0),0))+'</b><div class="muted">'+esc2(o.status||"नया ऑर्डर")+'</div></div></div>').join("")||'<div class="empty">अभी आपके कोई Orders नहीं हैं।</div>';
 };
 window.sellerEditProduct=async function(id){
  const ref=db.collection("products").doc(String(id)),snap=await ref.get();if(!snap.exists)return alert("Product नहीं मिला।");
  const p=snap.data();const price=prompt("नई कीमत (₹)",p.price);if(price===null)return;
  const stock=prompt("नया Stock",p.stock||0);if(stock===null)return;
  if(!Number.isFinite(Number(price))||Number(price)<=0||!Number.isFinite(Number(stock))||Number(stock)<0)return alert("कीमत और Stock सही भरें।");
  await ref.update({price:Number(price),stock:Math.floor(Number(stock)),updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
  alert("Product अपडेट हो गया।");window.renderSeller();
 };
})();