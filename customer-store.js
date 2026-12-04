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
 window.renderCats=function(){if(typeof cats!=="undefined"){const names=[...new Set(cats)];document.getElementById("categories").innerHTML=names.map(c=>'<button class="chip '+(c===activeCat?'active':'')+'" onclick=\'svSelectCategory(' + JSON.stringify(c) + ')\'>'+escText(c)+'</button>').join("");}else if(oldCats)oldCats();};
 const oldRenderCart=window.renderCart;
 window.renderCart=function(){
  if(oldRenderCart)oldRenderCart();
  const panel=document.getElementById("checkoutPanel");if(!panel||!Object.keys(cart).length)return;
  const sub=subtotal(),fee=delivery(sub),off=discount(sub),total=Math.max(0,sub+fee-off);
  let widget=document.getElementById("svCouponBox");
  if(!widget){widget=document.createElement("div");widget.id="svCouponBox";widget.className="panel";panel.prepend(widget);}
  widget.innerHTML='<label>Coupon Code</label><div class="row"><input id="svCouponCode" placeholder="कोड डालें" value="'+escText(appliedCoupon?.code||"")+'"><button type="button" onclick="svApplyCoupon()">Apply</button><button type="button" class="secondary" onclick="svRemoveCoupon()">Remove</button></div><p class="muted">'+escText(couponMessage)+'</p><div class="row between"><span>सामान</span><b>'+money(sub)+'</b></div><div class="row between"><span>डिलीवरी</span><b>'+money(fee)+'</b></div><div class="row between"><span>Discount</span><b>− '+money(off)+'</b></div><div class="row between"><strong>कुल देय</strong><strong>'+money(total)+'</strong></div>'+(shipping.deliveryEstimate?'<small class="muted">अनुमानित डिलीवरी: '+escText(shipping.deliveryEstimate)+'</small>':"");
  const orderBtn=panel.querySelector('button[onclick="placeOrder()"]');if(orderBtn)orderBtn.textContent="ऑर्डर करें • "+money(total);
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
  const order={id:"SV"+Date.now().toString().slice(-7),uid:user.uid,sellerUids:[...new Set(items.map(i=>i.sellerUid).filter(Boolean))],customerEmail:user.email||"",name,phone,address,payment:"Cash on Delivery",paymentStatus:"unpaid",items,subtotal:sub,deliveryFee:fee,discount:off,couponCode:appliedCoupon?.code||"",total,commission:Math.round(sub*0.05*100)/100,status:"नया ऑर्डर",statusHistory:[{status:"नया ऑर्डर",at:new Date().toISOString(),by:"customer"}],date:new Date().toLocaleString("hi-IN")};
  try{const ref=await db.collection("orders").add({...order,createdAt:firebase.firestore.FieldValue.serverTimestamp()});order.firestoreId=ref.id;orders.unshift(order);cart={};appliedCoupon=null;couponMessage="";save();updateCount();renderCart();alert("ऑर्डर Firebase में सेव हो गया! Order ID: "+order.id);}
  catch(e){console.error(e);alert("ऑर्डर सेव नहीं हुआ: "+e.message);}
 };
 db.collection("categories").onSnapshot(snap=>{
  if(typeof cats==="undefined")return;
  const cloud=snap.docs.map(d=>d.data().name).filter(Boolean);
  const defaults=["किराना","फल और सब्जियाँ","घरेलू सामान","पर्सनल केयर","कपड़े और फैशन","किचन सामान","इलेक्ट्रॉनिक्स","स्टेशनरी"];
  const merged=[...defaults,...cloud].filter((name,index,all)=>all.findIndex(x=>String(x).trim().normalize("NFC")===String(name).trim().normalize("NFC"))===index);
  cats.splice(0,cats.length,"सभी",...merged);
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
   box.innerHTML=docs.map(o=>'<div class="orderline"><div class="grow"><b>'+escText(o.id||o._docId)+'</b><div class="muted">'+escText(o.date||"")+' · '+escText(o.status||"नया ऑर्डर")+'</div>'+historyHtml+'<div class="muted">'+(o.items||[]).map(i=>escText(i.name)+' × '+i.qty).join(", ")+'</div><b>'+money(o.total||0)+'</b><div class="muted">Return: '+escText(returnByOrder[o._docId]?.status||o.returnStatus||"नहीं")+'</div></div>'+(["पूरा हुआ","डिलीवरी में","पैक किया","स्वीकार किया","नया ऑर्डर"].includes(o.status)&&!["requested","approved"].includes(o.returnStatus)?'<button class="smallbtn" onclick="customerRequestReturn(\''+o._docId+'\')">Return माँगें</button>':"")+'</div>').join("")||'<div class="empty">अभी कोई Order नहीं है।</div>';
  }catch(e){box.innerHTML='<div class="empty">Orders लोड नहीं हुए: '+escText(e.message)+'</div>';}
 }
 window.renderCustomerOrders=renderCustomerOrders;
 window.customerRequestCancellation=async function(id){
  const user=window.auth?.currentUser;if(!user)return alert("पहले Login करें।");
  const reason=prompt("ऑर्डर कैंसिल करने का कारण लिखें:");if(!reason||!reason.trim())return;
  try{
   const orderRef=db.collection("orders").doc(id),snap=await orderRef.get();
   if(!snap.exists||snap.data().uid!==user.uid)return alert("Order नहीं मिला।");
   const order=snap.data();
   if(!["नया ऑर्डर","स्वीकार किया"].includes(order.status)||["requested","approved"].includes(order.cancellationStatus))return alert("यह ऑर्डर अब कैंसिल अनुरोध के लिए उपलब्ध नहीं है।");
   await db.collection("cancellations").add({orderDocId:id,orderId:order.id||id,uid:user.uid,reason:reason.trim(),status:"requested",createdAt:firebase.firestore.FieldValue.serverTimestamp()});
   alert("कैंसिल अनुरोध Admin को भेज दिया गया। निर्णय आपके अकाउंट में दिखेगा।");svRenderAccount();
  }catch(e){alert("अनुरोध भेजा नहीं गया: "+e.message);}
 };
 window.customerRequestReturn=async function(id){
  const user=window.auth?.currentUser;if(!user)return alert("पहले Login करें।");
  const reason=prompt("Return का कारण लिखें:");if(!reason||!reason.trim())return;
  try{
   const ref=db.collection("orders").doc(id),snap=await ref.get();if(!snap.exists||snap.data().uid!==user.uid)return alert("Order नहीं मिला।");
   const order=snap.data();if(order.status!=="पूरा हुआ")return alert("Return केवल डिलीवरी पूरी होने के बाद माँग सकते हैं।");
   const existing=await db.collection("returns").where("uid","==",user.uid).where("orderDocId","==",id).get();
   if(!existing.empty)return alert("इस Order पर Return request पहले से मौजूद है।");
   await db.collection("returns").add({orderDocId:id,orderId:order.id||id,uid:user.uid,reason:reason.trim(),amount:Number(order.total||0),status:"requested",createdAt:firebase.firestore.FieldValue.serverTimestamp()});
   alert("Return request Admin को भेज दी गई।");if(window.svRenderAccount)svRenderAccount();renderCustomerOrders();
  }catch(e){alert("Return request नहीं भेजी गई: "+e.message);}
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


 // Customer account: profile, saved addresses, order tracking and support.
 const svStatusSteps=["नया ऑर्डर","स्वीकार किया","पैक किया","डिलीवरी में","पूरा हुआ"];
 window.svRenderAccount=async function(){
  const user=window.auth?.currentUser,profileBox=document.getElementById("customerProfile"),addressBox=document.getElementById("customerAddresses"),orderBox=document.getElementById("customerAccountOrders"),supportBox=document.getElementById("svMySupport");
  if(!profileBox||!addressBox||!orderBox)return;
  if(!user){profileBox.innerHTML='<div class="empty">अपना अकाउंट देखने के लिए Login करें। <button onclick="showTab(\'auth\')">Login करें</button></div>';addressBox.innerHTML="";orderBox.innerHTML="";if(supportBox)supportBox.innerHTML="";return;}
  profileBox.innerHTML='<div class="muted">प्रोफाइल लोड हो रही है...</div>';
  try{
   const snap=await db.collection("users").doc(user.uid).get(),p=snap.exists?snap.data():{};
   profileBox.innerHTML='<h3>मेरी जानकारी</h3><div class="formgrid"><div><label>पूरा नाम</label><input id="svProfileName" value="'+escText(p.name||"")+'" placeholder="पूरा नाम"></div><div><label>मोबाइल नंबर</label><input id="svProfilePhone" inputmode="numeric" maxlength="10" value="'+escText(p.phone||"")+'" placeholder="10 अंकों का मोबाइल"></div><div style="grid-column:1/-1"><label>ईमेल (Login ID)</label><input value="'+escText(user.email||"")+'" disabled></div></div><button onclick="svSaveProfile()">प्रोफाइल सेव करें</button> <button class="secondary" onclick="svSendPasswordReset()">पासवर्ड रीसेट ईमेल</button><p class="muted" id="svProfileMessage"></p>';
   const as=await db.collection("users").doc(user.uid).collection("addresses").get(),addresses=as.docs.map(d=>({id:d.id,...d.data()}));
   addressBox.innerHTML='<h3>मेरे डिलीवरी पते</h3><div class="formgrid"><div><label>पते का नाम</label><input id="svAddrLabel" placeholder="घर / ऑफिस"></div><div><label>मोबाइल नंबर</label><input id="svAddrPhone" inputmode="numeric" maxlength="10" value="'+escText(p.phone||"")+'" placeholder="10 अंकों का मोबाइल"></div><div style="grid-column:1/-1"><label>पूरा पता</label><textarea id="svAddrText" rows="2" placeholder="मकान, गली, मोहल्ला, गाँव/शहर"></textarea></div><div><label>जिला</label><input id="svAddrCity" placeholder="जिला / शहर"></div><div><label>पिन कोड</label><input id="svAddrPin" inputmode="numeric" maxlength="6" placeholder="6 अंकों का पिन कोड"></div></div><button onclick="svAddAddress()">नया पता सेव करें</button><div style="margin-top:12px">'+(addresses.map(a=>'<div class="orderline"><div class="grow"><b>'+escText(a.label||"डिलीवरी पता")+'</b>'+(a.isDefault?' <span class="pill">Default</span>':'')+'<div class="muted">'+escText(a.address||"")+', '+escText(a.city||"")+' - '+escText(a.pincode||"")+'</div><div class="muted">मोबाइल: '+escText(a.phone||"")+'</div></div>'+(a.isDefault?'':'<button class="smallbtn secondary" onclick="svSetDefaultAddress(\''+a.id+'\')">Default</button>')+'<button class="smallbtn" onclick="svDeleteAddress(\''+a.id+'\')">हटाएँ</button></div>').join("")||'<div class="empty">अभी कोई पता सेव नहीं है।</div>')+'</div>';
   orderBox.innerHTML='<div class="muted">आपके ऑर्डर लोड हो रहे हैं...</div>';
   const oq=await db.collection("orders").where("uid","==",user.uid).get(),os=oq.docs.map(d=>({...d.data(),_docId:d.id})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
   const cancellationSnap=await db.collection("cancellations").where("uid","==",user.uid).get(),cancellationByOrder={};cancellationSnap.docs.forEach(d=>{const x=d.data();cancellationByOrder[x.orderDocId]=x;});
   const returnSnap=await db.collection("returns").where("uid","==",user.uid).get(),returnByOrder={};returnSnap.docs.forEach(d=>{const x=d.data();returnByOrder[x.orderDocId||x.orderId]=x;});
   const reviewedSnap=await db.collection("reviews").where("uid","==",user.uid).get(),reviewedOrders=new Set(reviewedSnap.docs.map(d=>String(d.data().orderId)));
   orderBox.innerHTML=os.length?os.map(o=>{
    const status=o.status||"नया ऑर्डर",pos=svStatusSteps.indexOf(status),cancel=status==="रद्द";
    const timeline=cancel?'<span class="pill">ऑर्डर रद्द</span>':svStatusSteps.map((st,i)=>'<span style="display:inline-block;margin:3px 5px 3px 0;padding:5px 8px;border-radius:9px;background:'+(i<=pos?'#e9f7ef':'#f1eff6')+';color:'+(i<=pos?'#168653':'#888')+';font-size:11px">'+(i<=pos?'✓ ':'')+escText(st)+'</span>').join("");
     const history=Array.isArray(o.statusHistory)?o.statusHistory:[],historyHtml=history.length?'<div class="muted" style="margin-top:7px"><b>स्थिति का इतिहास</b><br>'+history.slice().reverse().map(h=>escText(h.status)+" · "+escText(h.at?new Date(h.at).toLocaleString("hi-IN"):"")).join("<br>")+"</div>":"";
    return '<div class="orderline" style="align-items:flex-start"><div class="grow"><b>Order: '+escText(o.id||o._docId)+'</b><div class="muted">'+escText(o.date||"")+' · '+escText(o.payment||"")+'</div><div style="margin:8px 0">'+timeline+'</div>'+historyHtml+'<div class="muted">'+(o.items||[]).map(i=>escText(i.name)+' × '+Number(i.qty||0)).join(", ")+'</div><b>'+money(o.total||0)+'</b><div class="muted">Payment: '+escText(o.paymentStatus||"unpaid")+' · Return: '+escText(o.returnStatus||"नहीं")+'</div>'+'<div class="muted">Cancellation: '+escText(cancellationByOrder[o._docId]?.status||o.cancellationStatus||"कोई अनुरोध नहीं")+'</div>'+(o.statusUpdatedAt?.toDate?'<div class="muted">आखिरी अपडेट: '+escText(o.statusUpdatedAt.toDate().toLocaleString("hi-IN"))+'</div>':'')+((["नया ऑर्डर","स्वीकार किया"].includes(status))&&!["requested","approved"].includes(cancellationByOrder[o._docId]?.status||o.cancellationStatus)?'<button class="smallbtn secondary" onclick="customerRequestCancellation(\''+o._docId+'\')">ऑर्डर कैंसिल अनुरोध</button>':'')+(status==="पूरा हुआ"&&!returnByOrder[o._docId]&&!["requested","approved"].includes(o.returnStatus)?'<button class="smallbtn secondary" onclick="customerRequestReturn(\''+o._docId+'\')">Return माँगें</button>':"")+(status==="पूरा हुआ"&&!reviewedOrders.has(o._docId)?'<button class="smallbtn" onclick="svReviewOrder(\''+o._docId+'\')">Review दें</button>':'')+'</div></div>';
   }).join(""):'<div class="empty">अभी कोई ऑर्डर नहीं है।</div>';
   if(supportBox){const sq=await db.collection("supportTickets").where("uid","==",user.uid).get();supportBox.innerHTML=sq.docs.map(d=>{const t=d.data();return '<div class="orderline"><div class="grow"><b>'+escText(t.topic||"Support")+'</b><div class="muted">'+escText(t.message||"")+'</div><div class="muted">स्थिति: '+escText(t.status||"open")+'</div></div></div>';}).join("")||'<p class="muted">अभी कोई सहायता अनुरोध नहीं है।</p>';}
  }catch(e){profileBox.innerHTML='<div class="empty">अकाउंट लोड नहीं हुआ: '+escText(e.message)+'</div>';}
 };
 window.svSaveProfile=async function(){const u=auth.currentUser;if(!u)return;const name=document.getElementById("svProfileName").value.trim(),phone=document.getElementById("svProfilePhone").value.trim();if(!name||!/^[0-9]{10}$/.test(phone))return alert("नाम और सही 10 अंकों का मोबाइल नंबर भरें।");try{await db.collection("users").doc(u.uid).set({name,phone,email:u.email||""},{merge:true});document.getElementById("svProfileMessage").textContent="प्रोफाइल अपडेट हो गई।";}catch(e){alert("प्रोफाइल सेव नहीं हुई: "+e.message);}};
 window.svSendPasswordReset=async function(){const u=auth.currentUser;if(!u?.email)return;try{await auth.sendPasswordResetEmail(u.email);alert("पासवर्ड रीसेट लिंक आपके ईमेल पर भेज दिया गया।");}catch(e){alert(e.message);}};
 window.svAddAddress=async function(){const u=auth.currentUser;if(!u)return;const label=document.getElementById("svAddrLabel").value.trim(),phone=document.getElementById("svAddrPhone").value.trim(),address=document.getElementById("svAddrText").value.trim(),city=document.getElementById("svAddrCity").value.trim(),pincode=document.getElementById("svAddrPin").value.trim();if(!phone.match(/^[0-9]{10}$/)||!address||!city||!pincode.match(/^[0-9]{6}$/))return alert("मोबाइल, पूरा पता, जिला और सही 6 अंकों का पिन कोड भरें।");const ref=db.collection("users").doc(u.uid).collection("addresses");try{const old=await ref.get();await ref.add({label:label||"घर",phone,address,city,pincode,isDefault:old.empty,createdAt:firebase.firestore.FieldValue.serverTimestamp()});svRenderAccount();}catch(e){alert("पता सेव नहीं हुआ: "+e.message);}};
 window.svSetDefaultAddress=async function(id){const u=auth.currentUser;if(!u)return;const ref=db.collection("users").doc(u.uid).collection("addresses"),q=await ref.get();const batch=db.batch();q.docs.forEach(d=>batch.update(d.ref,{isDefault:d.id===id}));try{await batch.commit();svRenderAccount();}catch(e){alert(e.message);}};
 window.svDeleteAddress=async function(id){const u=auth.currentUser;if(!u||!confirm("यह पता हटाएँ?"))return;try{await db.collection("users").doc(u.uid).collection("addresses").doc(id).delete();svRenderAccount();}catch(e){alert(e.message);}};
 window.svReviewOrder=async function(id){const u=auth.currentUser;if(!u)return;const ref=db.collection("orders").doc(id),s=await ref.get();if(!s.exists||s.data().uid!==u.uid||s.data().status!=="पूरा हुआ")return alert("यह ऑर्डर समीक्षा के लिए उपलब्ध नहीं है।");const item=(s.data().items||[])[0];if(!item)return;const rating=Number(prompt("1 से 5 तक Rating दें", "5"));if(!Number.isInteger(rating)||rating<1||rating>5)return alert("1 से 5 तक सही Rating दें।");const comment=prompt("अपना अनुभव लिखें:")||"";try{const existing=await db.collection("reviews").where("uid","==",u.uid).where("orderId","==",id).limit(1).get();if(!existing.empty)return alert("इस ऑर्डर की समीक्षा पहले ही भेजी जा चुकी है।");await db.collection("reviews").add({uid:u.uid,orderId:id,productId:String(item.productId||""),productName:item.name||"",rating,comment,status:"requested",createdAt:firebase.firestore.FieldValue.serverTimestamp()});alert("आपकी समीक्षा Admin approval के लिए भेज दी गई।");svRenderAccount();}catch(e){alert("Review भेजी नहीं गई: "+e.message);}};
 window.svSendSupport=async function(){const u=auth.currentUser;if(!u){showTab("auth");return;}const topic=document.getElementById("svSupportTopic").value,message=document.getElementById("svSupportMessage").value.trim();if(message.length<8)return alert("कृपया समस्या थोड़ी विस्तार से लिखें।");try{await db.collection("supportTickets").add({uid:u.uid,email:u.email||"",topic,message,status:"open",createdAt:firebase.firestore.FieldValue.serverTimestamp()});document.getElementById("svSupportMessage").value="";document.getElementById("svSupportStatus").textContent="आपका अनुरोध भेज दिया गया।";svRenderAccount();}catch(e){alert("अनुरोध नहीं भेजा गया: "+e.message);}};
 const priorAccountShowTab=window.showTab;
 window.showTab=function(t){priorAccountShowTab(t);if(t==="account")svRenderAccount();};
 window.auth?.onAuthStateChanged(user=>{if(user&&!document.getElementById("account").classList.contains("hide"))svRenderAccount();});

})();