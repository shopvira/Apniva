(function(){
 let shipping={deliveryFee:0,freeAbove:0,deliveryEstimate:""};
 let activeBanners=[];
 let appliedCoupon=null;
 let couponMessage="";
 const escText=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const amount=v=>Number(v||0);
 function subtotal(){return Object.entries(cart).reduce((sum,[id,qty])=>{const p=products.find(x=>String(x.id)===String(id));return sum+(p?amount(p.price)*qty:0);},0);}
 function delivery(sub){return shipping.freeAbove>0&&sub>=shipping.freeAbove?0:amount(shipping.deliveryFee);}
 function discount(sub){if(!appliedCoupon)return 0;const c=appliedCoupon;if(sub<amount(c.minOrder))return 0;return Math.min(sub,c.type==="percent"?sub*Math.min(100,amount(c.value))/100:amount(c.value),sub);}
 function bannerHtml(){const el=document.getElementById("customerBanners");if(!el)return;el.innerHTML=activeBanners.length?activeBanners.map(b=>'<a class="sv-banner" href="'+escText(b.link||"#")+'" '+(!b.link?'onclick="return false"':'')+'>'+(b.imageUrl?'<img src="'+escText(b.imageUrl)+'" alt="'+escText(b.title||"ShopVira offer")+'">':'')+'<span><b>'+escText(b.title||"ShopVira")+'</b><small>'+escText(b.subtitle||"खास ऑफर देखें")+'</small></span></a>').join(""):"";}
 const oldCats=window.renderCats;
 window.renderCats=function(){if(typeof cats!=="undefined"){const names=[...new Set(cats)];document.getElementById("categories").innerHTML=names.map(c=>'<button class="chip '+(c===activeCat?'active':'')+'" onclick="activeCat='+JSON.stringify(c)+';renderCats();renderProducts()">'+escText(c)+'</button>').join("");}else if(oldCats)oldCats();};
 const oldRenderCart=window.renderCart;
 window.renderCart=function(){
  if(oldRenderCart)oldRenderCart();
  const panel=document.getElementById("checkoutPanel");if(!panel||!Object.keys(cart).length)return;
  const sub=subtotal(),fee=delivery(sub),off=discount(sub),total=Math.max(0,sub+fee-off);
  let widget=document.getElementById("svCouponBox");
  if(!widget){widget=document.createElement("div");widget.id="svCouponBox";widget.className="panel";panel.prepend(widget);}
  widget.innerHTML='<label>Coupon Code</label><div class="row"><input id="svCouponCode" placeholder="कोड डालें" value="'+escText(appliedCoupon?.code||"")+'"><button type="button" onclick="svApplyCoupon()">Apply</button><button type="button" class="secondary" onclick="svRemoveCoupon()">Remove</button></div><p class="muted">'+escText(couponMessage)+'</p><div class="row between"><span>सामान</span><b>'+money(sub)+'</b></div><div class="row between"><span>डिलीवरी</span><b>'+money(fee)+'</b></div><div class="row between"><span>Discount</span><b>− '+money(off)+'</b></div><div class="row between"><strong>कुल देय</strong><strong>'+money(total)+'</strong></div>'+(shipping.deliveryEstimate?'<small class="muted">अनुमानित डिलीवरी: '+escText(shipping.deliveryEstimate)+'</small>':"");
 };
 window.svApplyCoupon=async function(){
  const code=(document.getElementById("svCouponCode")?.value||"").trim().toUpperCase();if(!code)return alert("Coupon code भरें।");
  try{
   const q=await db.collection("coupons").where("code","==",code).limit(1).get();
   if(q.empty){appliedCoupon=null;couponMessage="यह Coupon उपलब्ध नहीं है।";renderCart();return;}
   const c=q.docs[0].data(),sub=subtotal(),expiry=c.expires?new Date(c.expires+"T23:59:59"):null;
   if(c.active===false||(expiry&&!isNaN(expiry)&&expiry<new Date())||sub<amount(c.minOrder)){appliedCoupon=null;couponMessage="Coupon की शर्तें पूरी नहीं हुईं।";renderCart();return;}
   if(!["percent","fixed"].includes(String(c.type).toLowerCase())||amount(c.value)<=0){appliedCoupon=null;couponMessage="Coupon configuration सही नहीं है।";renderCart();return;}
   appliedCoupon={...c,code};couponMessage="Coupon लागू हो गया।";renderCart();
  }catch(e){couponMessage="Coupon जाँच नहीं हो सकी: "+e.message;renderCart();}
 };
 window.svRemoveCoupon=function(){appliedCoupon=null;couponMessage="Coupon हटा दिया गया।";renderCart();};
 const oldPlaceOrder=window.placeOrder;
 window.placeOrder=async function(){
  const user=window.auth?.currentUser;if(!user){alert("ऑर्डर करने से पहले Login करें।");showTab("auth");return;}
  const profile=await db.collection("users").doc(user.uid).get();
  if(profile.exists&&profile.data().blocked===true){alert("आपका Customer account अस्थायी रूप से Block है। Support से संपर्क करें।");return;}
  const name=document.getElementById("cname")?.value.trim(),phone=document.getElementById("cphone")?.value.trim(),address=document.getElementById("caddress")?.value.trim();
  if(!name||!/^[0-9]{10}$/.test(phone)||!address){alert("कृपया नाम, सही 10 अंकों का मोबाइल नंबर और पूरा पता भरें।");return;}
  const items=Object.entries(cart).map(([id,qty])=>{const p=products.find(x=>String(x.id)===String(id));return p?{productId:String(p.id),name:p.name,price:amount(p.price),qty,seller:p.seller||"ShopVira Seller",sellerUid:p.sellerUid||""}:null;}).filter(Boolean);
  if(!items.length){alert("आपका Cart खाली है।");return;}
  const sub=items.reduce((n,x)=>n+x.price*x.qty,0),fee=delivery(sub),off=discount(sub),total=Math.max(0,sub+fee-off);
  const order={id:"SV"+Date.now().toString().slice(-7),uid:user.uid,sellerUids:[...new Set(items.map(i=>i.sellerUid).filter(Boolean))],customerEmail:user.email||"",name,phone,address,payment:document.getElementById("cpay").value,items,subtotal:sub,deliveryFee:fee,discount:off,couponCode:appliedCoupon?.code||"",total,commission:Math.round(sub*0.05*100)/100,status:"नया ऑर्डर",date:new Date().toLocaleString("hi-IN")};
  try{const ref=await db.collection("orders").add({...order,createdAt:firebase.firestore.FieldValue.serverTimestamp()});order.firestoreId=ref.id;orders.unshift(order);cart={};appliedCoupon=null;couponMessage="";save();updateCount();renderCart();alert("ऑर्डर Firebase में सेव हो गया! Order ID: "+order.id);}
  catch(e){console.error(e);alert("ऑर्डर सेव नहीं हुआ: "+e.message);}
 };
 db.collection("categories").onSnapshot(snap=>{
  if(typeof cats==="undefined")return;
  const cloud=snap.docs.map(d=>d.data().name).filter(Boolean);
  const base=["सभी",...cloud];cats.splice(0,cats.length,...(cloud.length?base:["सभी","किराना","फल और सब्जियाँ","घरेलू सामान","पर्सनल केयर","कपड़े और फैशन","किचन सामान","इलेक्ट्रॉनिक्स","स्टेशनरी"]));
  renderCats();renderProducts();
 },err=>console.warn("Category sync:",err.message));
 db.collection("banners").where("active","==",true).onSnapshot(snap=>{activeBanners=snap.docs.map(d=>d.data());bannerHtml();},err=>console.warn("Banner sync:",err.message));
 db.collection("settings").doc("shipping").onSnapshot(doc=>{if(doc.exists)shipping={...shipping,...doc.data()};if(!document.getElementById("cart").classList.contains("hide"))renderCart();},err=>console.warn("Shipping settings:",err.message));

 async function renderCustomerOrders(){
  const box=document.getElementById("customerOrders"),user=auth.currentUser;
  if(!box)return;
  if(!user){box.innerHTML='<div class="empty">अपने Orders देखने के लिए Login करें। <button onclick="showTab(\'auth\')">Login</button></div>';return;}
  box.innerHTML='<div class="muted">आपके Orders लोड हो रहे हैं...</div>';
  try{
   const q=await db.collection("orders").where("uid","==",user.uid).get();
   const docs=q.docs.map(d=>({...d.data(),_docId:d.id})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
   box.innerHTML=docs.map(o=>'<div class="orderline"><div class="grow"><b>'+escText(o.id||o._docId)+'</b><div class="muted">'+escText(o.date||"")+' · '+escText(o.status||"नया ऑर्डर")+'</div><div class="muted">'+(o.items||[]).map(i=>escText(i.name)+' × '+i.qty).join(", ")+'</div><b>'+money(o.total||0)+'</b><div class="muted">Return: '+escText(o.returnStatus||"नहीं")+'</div></div>'+(["पूरा हुआ","डिलीवरी में","पैक किया","स्वीकार किया","नया ऑर्डर"].includes(o.status)&&!["requested","approved"].includes(o.returnStatus)?'<button class="smallbtn" onclick="customerRequestReturn(\''+o._docId+'\')">Return माँगें</button>':"")+'</div>').join("")||'<div class="empty">अभी कोई Order नहीं है।</div>';
  }catch(e){box.innerHTML='<div class="empty">Orders लोड नहीं हुए: '+escText(e.message)+'</div>';}
 }
 window.renderCustomerOrders=renderCustomerOrders;
 window.customerRequestReturn=async function(id){
  const user=auth.currentUser;if(!user)return alert("पहले Login करें।");
  const reason=prompt("Return का कारण लिखें:");if(!reason||!reason.trim())return;
  const ref=db.collection("orders").doc(id),snap=await ref.get();if(!snap.exists||snap.data().uid!==user.uid)return alert("Order नहीं मिला।");
  if(snap.data().returnStatus==="requested"||snap.data().returnStatus==="approved")return alert("इस Order पर Return पहले से दर्ज है।");
  await db.collection("returns").add({orderId:id,uid:user.uid,reason:reason.trim(),amount:Number(snap.data().total||0),status:"requested",createdAt:firebase.firestore.FieldValue.serverTimestamp()});
  await ref.update({returnStatus:"requested"});
  alert("Return request Admin को भेज दी गई।");renderCustomerOrders();
 };
 const oldShowTab=window.showTab;
 window.showTab=function(t){oldShowTab(t);if(t==="cart")renderCustomerOrders();};


 // Customer Wishlist: stored per signed-in user in Firestore.
 let wishlistIds=new Set();
 async function loadWishlist(){
  const box=document.getElementById("customerWishlist"),user=window.auth?.currentUser;
  if(!box)return;
  if(!user){box.innerHTML='<div class="empty">Wishlist के लिए पहले Login करें। <button onclick="showTab(\'auth\')">Login</button></div>';return;}
  box.innerHTML='<div class="muted">Wishlist लोड हो रही है...</div>';
  try{
   const snap=await db.collection("users").doc(user.uid).collection("wishlist").get();
   wishlistIds=new Set(snap.docs.map(d=>String(d.id)));
   const saved=snap.docs.map(d=>({id:String(d.id),...d.data()}));
   box.innerHTML=saved.length?saved.map(w=>{
    const p=products.find(x=>String(x.id)===w.id)||w;
    const safeId=Number(w.id)||JSON.stringify(w.id);
    return '<div class="cartline"><div style="font-size:28px">'+escText(p.emoji||"🛍️")+'</div><div class="grow"><b>'+escText(p.name||"Product")+'</b><div class="muted">'+money(p.price||0)+'</div></div><button class="smallbtn" onclick="addToCart('+safeId+')">कार्ट में डालें</button><button class="secondary smallbtn" onclick="svToggleWishlist('+safeId+')">हटाएँ</button></div>';
   }).join(""):'<div class="empty">आपकी Wishlist अभी खाली है। Products पर ♡ दबाकर सामान सेव करें।</div>';
  }catch(e){box.innerHTML='<div class="empty">Wishlist लोड नहीं हुई: '+escText(e.message)+'</div>';}
 }
 window.svToggleWishlist=async function(id){
  const user=window.auth?.currentUser;if(!user){alert("Wishlist सेव करने के लिए Login करें।");showTab("auth");return;}
  const p=products.find(x=>String(x.id)===String(id));if(!p){alert("Product नहीं मिला।");return;}
  const ref=db.collection("users").doc(user.uid).collection("wishlist").doc(String(id));
  try{
   const snap=await ref.get();
   if(snap.exists){await ref.delete();wishlistIds.delete(String(id));}
   else{await ref.set({productId:String(id),name:p.name,price:Number(p.price||0),emoji:p.emoji||"🛍️",cat:p.cat||"",savedAt:firebase.firestore.FieldValue.serverTimestamp()});wishlistIds.add(String(id));}
   if(!document.getElementById("wishlist").classList.contains("hide"))await loadWishlist();
   document.querySelectorAll('#products button[title="Wishlist"]').forEach(b=>{if((b.getAttribute("onclick")||"").includes(String(id)))b.textContent=wishlistIds.has(String(id))?"♥":"♡";});
  }catch(e){alert("Wishlist अपडेट नहीं हुई: "+e.message);}
 };
 const oldWishlistShowTab=window.showTab;
 window.showTab=function(t){oldWishlistShowTab(t);if(t==="wishlist")loadWishlist();};
 window.auth?.onAuthStateChanged(user=>{if(user&&!document.getElementById("wishlist").classList.contains("hide"))loadWishlist();else if(!user)wishlistIds.clear();});

})();