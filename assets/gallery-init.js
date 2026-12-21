(() => {
 const host=document.getElementById('projects-gallery');if(!host)return;
 let gallery, mounted=false;
 const mount=()=>{
  if(mounted||!window.KiwiFixGallery)return;mounted=true;
  // Native supplied component, zero change to its spatial layout and interaction.
  const embedded=window.KiwiFixOfflineGalleryTextures;
  gallery=window.KiwiFixGallery.mount(host,{assetBase:'assets/gallery/',offlineTextures:embedded});
  window.KiwiFixProjectGallery=gallery;
  // Presentation-only localisation: never changes photographs or spatial parameters.
  const translate={"Wall-mounted indoor unit":"壁挂式室内机","Timber kitchen fit-out":"木质厨房翻新","Timber entry steps":"木质入口台阶","External downpipe fitting":"外部落水管配件","Rangehood maintenance":"油烟机检修","Interior stair carpentry":"室内楼梯木工","Garden deck boards":"庭院露台板","Appliance cooling assembly":"家电制冷组件","Metal roof fastener":"金属屋顶固定件","Terracotta ridge detail":"陶瓦屋脊细节","Exterior stair tiles":"室外台阶贴砖","Sink waste fitting":"水槽排水配件","Timber-framed window":"木框窗户","Finished interior walls":"室内墙面完成效果","Outdoor heat-pump units":"热泵室外机","Timber retaining wall":"木质挡土墙","Kitchen finishing work":"厨房饰面施工","Exterior stair framing":"室外楼梯框架","Pendant light fitting":"吊灯配件","Exterior repainting":"外墙重新粉刷","Kitchen sink fitting":"厨房水槽配件","Cooktop servicing":"灶具检修","Perimeter drainage work":"周边排水施工","Fence rail repair":"围栏横梁维修","Living room repaint":"客厅重新粉刷","Prepared shower niche":"淋浴壁龛基层","Open timber deck":"开放式木露台","Restored front door":"修复后的入户门","Replacement vanity":"更换后的浴室柜","Digital door lock":"电子门锁","Repaired tile roof":"修复后的瓦屋顶","Metal garden fencing":"金属庭院围栏","Timber boundary fence":"木质边界围栏","Appliance service compartment":"家电检修舱","Glass bath screen":"玻璃浴屏","Kitchen and island":"厨房与岛台","Cornice and lining work":"顶角线与板材施工","Roller garage door":"卷帘车库门","Tile and timber bathroom":"瓷砖与木饰面浴室","Roof valley flashing":"屋面谷沟泛水","Shower floor preparation":"淋浴地面准备","Wet-area seams":"湿区接缝","Metal roof patch":"金属屋面局部修补","Shower waterproofing":"淋浴防水","Wall tile installation":"墙面贴砖","Replacement metal roof":"更换后的金属屋面","Exposed shower framing":"淋浴区外露框架","Rain gutter detail":"天沟细节","Shower enclosure and vanity":"淋浴隔断与浴室柜","Interior partition work":"室内隔墙施工","Ceiling light fitting":"吸顶灯配件","Refinished timber flooring":"翻新后的木地板","Window trim painting":"窗边饰条粉刷","Replacement garden shed":"更换后的庭院储物棚","Cabinetry and cooker hood":"橱柜与油烟机","Exterior stair landing":"室外楼梯平台","Covered deck surface":"有顶露台表面","Shower floor tile fitting":"淋浴地砖铺设","Shower membrane application":"淋浴防水膜施工","Recessed lighting":"嵌入式照明","Balcony waterproofing edge":"阳台防水收边","Interior painting in progress":"室内粉刷施工中","Bathroom renovation details":"浴室翻新细节","Wall outlet fittings":"墙面插座配件","Window flyscreens":"窗户纱网","Corrugated roof surface":"波纹金属屋面","Tiled kitchen splashback":"厨房瓷砖防溅墙","Compact bathroom finish":"小型浴室饰面","Recessed shower and vanity":"嵌入式淋浴区与浴室柜","Pipe connection repair":"管道连接维修","Facade and balustrade":"外立面与栏杆","Refinished window frame":"翻新后的窗框","Appliances & HVAC":"家电与暖通","Kitchens":"厨房","Decks & fencing":"露台与围栏","Plumbing & drainage":"水管与排水","Carpentry & openings":"木工与门窗","Roofing":"屋面","Waterproofing & tiling":"防水与贴砖","Painting & finishes":"粉刷与饰面","Lighting & electrical":"照明与电气","Bathrooms":"浴室","Project photography":"施工案例照片","Previous photo":"上一张照片","Next photo":"下一张照片","Photo navigation":"照片导航","Close":"关闭","Close photo":"关闭照片","Close gallery":"关闭相册","3D photo model. Use the left and right arrows to rotate, Space to pause or resume, and Enter to browse photos.":"三维照片模型。左右方向键旋转，空格键暂停或继续，回车浏览照片。","80 PHOTOGRAPHS":"80 张照片","Browse all 80 photos":"浏览全部80张照片","Exterior weatherboard cladding":"外墙横向挂板","Deck joists and bearers":"露台底部搁栅和承重梁","Toilet replacement in progress":"马桶更换施工","Corner window curtain fitting":"转角窗窗帘安装","Decorative steel driveway gate":"车道钢制双开门","Timber hallway flooring":"走廊木地板","Covered patio framing":"有顶庭院的木构架","Built-in wardrobe fit-out":"内嵌衣柜安装"};
  const reverse=Object.fromEntries(Object.entries(translate).map(([a,b])=>[b,a]));
  const localise=()=>{
    const dict=document.documentElement.lang.startsWith('zh')?translate:reverse;
    host.querySelectorAll('.kf-tile span,.kf-dialog-head h3,.kf-meta,.kf-category,.kf-stage-note,.kf-browse').forEach(el=>{const next=dict[el.textContent.trim()];if(next&&next!==el.textContent)el.textContent=next;});
    host.querySelectorAll('[aria-label]').forEach(el=>{const key=el.getAttribute('aria-label');if(dict[key])el.setAttribute('aria-label',dict[key]);});
  };
  const galleryObserver=new MutationObserver(localise);galleryObserver.observe(host,{childList:true,subtree:true,characterData:true});
  new MutationObserver(localise).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});localise();

  document.querySelector('#gallery-open-grid')?.addEventListener('click',()=>gallery.openGrid());
 };
 const button=document.getElementById('gallery-open-grid');
 button?.addEventListener('click',()=>{if(!mounted){mount();gallery?.openGrid();}});
 if('IntersectionObserver' in window){const io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){mount();io.disconnect();}},{rootMargin:'100% 0px'});io.observe(host);}
 else mount();
})();
