(() => {
  'use strict';

  const host = document.getElementById('projects-gallery');
  if (!host) return;

  const button = document.getElementById('gallery-open-grid');
  const runtimeURL = document.currentScript?.dataset.galleryRuntime;
  const assetBase = 'assets/gallery/';
  const mobile = window.matchMedia('(max-width: 680px)');
  const embedded = window.KiwiFixOfflineGalleryTextures;
  const saveData = navigator.connection?.saveData;
  let runtimePromise, gallery, opening = false, warming = false;

  // The initial texture order comes from the existing wall's first visible faces.
  const firstThumbnails = [
    'kf-0393', 'kf-1170', 'kf-1551', 'kf-1650', 'kf-1761', 'kf-0607',
    'kf-1649', 'kf-0995', 'kf-1990', 'kf-0563', 'kf-0599', 'kf-1558',
    'kf-1752', 'kf-0529', 'kf-1770', 'kf-2375'
  ];

  const resolvePhotoAsset = path => !embedded && mobile.matches
    ? assetBase + 'web-v1/' + path
    : undefined;

  function loadRuntime() {
    if (window.KiwiFixGallery) return Promise.resolve(window.KiwiFixGallery);
    if (!runtimeURL) return Promise.resolve(null);
    if (!runtimePromise) {
      const script = document.createElement('script');
      script.src = runtimeURL;
      script.async = true;
      runtimePromise = new Promise(resolve => {
        const finish = () => {
          if (!window.KiwiFixGallery) {
            script.remove();
            runtimePromise = undefined;
          }
          resolve(window.KiwiFixGallery || null);
        };
        script.onload = finish;
        script.onerror = finish;
        document.head.append(script);
      });
    }
    return runtimePromise;
  }

  function warm() {
    if (warming || embedded || saveData || document.hidden || !/^https?:$/.test(location.protocol)) return;
    warming = true;
    void loadRuntime();

    const pending = firstThumbnails.map(id => 'thumbs/' + id + '.webp');
    const active = new Set();
    function refill() {
      if (document.hidden) return;
      while (active.size < 3 && pending.length) {
        const path = pending.shift();
        const image = new Image();
        active.add(image);
        image.crossOrigin = 'anonymous';
        image.fetchPriority = 'low';
        image.onload = image.onerror = () => {
          active.delete(image);
          refill();
        };
        image.src = resolvePhotoAsset(path) || assetBase + path;
      }
    }
    if ('requestIdleCallback' in window) requestIdleCallback(refill, { timeout: 350 });
    else setTimeout(refill, 0);
    document.addEventListener('visibilitychange', refill);
  }

  function localiseGallery(gallery) {
    // Presentation-only localisation: never changes photographs or spatial parameters.
    const translate={"Wall-mounted indoor unit":"壁挂式室内机","Timber kitchen fit-out":"木质厨房翻新","Timber entry steps":"木质入口台阶","External downpipe fitting":"外部落水管配件","Rangehood maintenance":"油烟机检修","Interior stair carpentry":"室内楼梯木工","Garden deck boards":"庭院露台板","Appliance cooling assembly":"家电制冷组件","Metal roof fastener":"金属屋顶固定件","Terracotta ridge detail":"陶瓦屋脊细节","Exterior stair tiles":"室外台阶贴砖","Sink waste fitting":"水槽排水配件","Timber-framed window":"木框窗户","Finished interior walls":"室内墙面完成效果","Outdoor heat-pump units":"热泵室外机","Timber retaining wall":"木质挡土墙","Kitchen finishing work":"厨房饰面施工","Exterior stair framing":"室外楼梯框架","Pendant light fitting":"吊灯配件","Exterior repainting":"外墙重新粉刷","Kitchen sink fitting":"厨房水槽配件","Cooktop servicing":"灶具检修","Perimeter drainage work":"周边排水施工","Fence rail repair":"围栏横梁维修","Living room repaint":"客厅重新粉刷","Prepared shower niche":"淋浴壁龛基层","Open timber deck":"开放式木露台","Restored front door":"修复后的入户门","Replacement vanity":"更换后的浴室柜","Digital door lock":"电子门锁","Repaired tile roof":"修复后的瓦屋顶","Metal garden fencing":"金属庭院围栏","Timber boundary fence":"木质边界围栏","Appliance service compartment":"家电检修舱","Glass bath screen":"玻璃浴屏","Kitchen and island":"厨房与岛台","Cornice and lining work":"顶角线与板材施工","Roller garage door":"卷帘车库门","Tile and timber bathroom":"瓷砖与木饰面浴室","Roof valley flashing":"屋面谷沟泛水","Shower floor preparation":"淋浴地面准备","Wet-area seams":"湿区接缝","Metal roof patch":"金属屋面局部修补","Shower waterproofing":"淋浴防水","Wall tile installation":"墙面贴砖","Replacement metal roof":"更换后的金属屋面","Exposed shower framing":"淋浴区外露框架","Rain gutter detail":"天沟细节","Shower enclosure and vanity":"淋浴隔断与浴室柜","Interior partition work":"室内隔墙施工","Ceiling light fitting":"吸顶灯配件","Refinished timber flooring":"翻新后的木地板","Window trim painting":"窗边饰条粉刷","Replacement garden shed":"更换后的庭院储物棚","Cabinetry and cooker hood":"橱柜与油烟机","Exterior stair landing":"室外楼梯平台","Covered deck surface":"有顶露台表面","Shower floor tile fitting":"淋浴地砖铺设","Shower membrane application":"淋浴防水膜施工","Recessed lighting":"嵌入式照明","Balcony waterproofing edge":"阳台防水收边","Interior painting in progress":"室内粉刷施工中","Bathroom renovation details":"浴室翻新细节","Wall outlet fittings":"墙面插座配件","Window flyscreens":"窗户纱网","Corrugated roof surface":"波纹金属屋面","Tiled kitchen splashback":"厨房瓷砖防溅墙","Compact bathroom finish":"小型浴室饰面","Recessed shower and vanity":"嵌入式淋浴区与浴室柜","Pipe connection repair":"管道连接维修","Facade and balustrade":"外立面与栏杆","Refinished window frame":"翻新后的窗框","Appliances & HVAC":"家电与暖通","Kitchens":"厨房","Decks & fencing":"露台与围栏","Plumbing & drainage":"水管与排水","Carpentry & openings":"木工与门窗","Roofing":"屋面","Waterproofing & tiling":"防水与贴砖","Painting & finishes":"粉刷与饰面","Lighting & electrical":"照明与电气","Bathrooms":"浴室","Project photography":"施工案例照片","Previous photo":"上一张照片","Next photo":"下一张照片","Photo navigation":"照片导航","Close":"关闭","Close photo":"关闭照片","Close gallery":"关闭相册","3D photo model. Use the left and right arrows to rotate, Space to pause or resume, and Enter to browse photos.":"三维照片模型。左右方向键旋转，空格键暂停或继续，回车浏览照片。","80 PHOTOGRAPHS":"80 张照片","Browse all 80 photos":"浏览全部80张照片","Exterior weatherboard cladding":"外墙横向挂板","Deck joists and bearers":"露台底部搁栅和承重梁","Toilet replacement in progress":"马桶更换施工","Corner window curtain fitting":"转角窗窗帘安装","Decorative steel driveway gate":"车道钢制双开门","Timber hallway flooring":"走廊木地板","Covered patio framing":"有顶庭院的木构架","Built-in wardrobe fit-out":"内嵌衣柜安装"};
    Object.assign(translate,{"Red tiled roof inspection":"红瓦屋面检查","Timber roof framing":"屋顶木构架","Garden block wall":"庭院砌块矮墙","Rotary clothesline":"庭院旋转晾衣架","Painted deck balustrade":"露台栏杆刷漆","Drainage beside entry steps":"入口台阶排水改造","Dryer installation":"烘干机安装","Green tiled shower floor":"绿色淋浴地砖","Concrete driveway repair":"混凝土车道修补","Translucent roof panel":"屋面采光板","External window opening":"外墙窗体维修","Timber floorboard replacement":"木地板板条更换","Sliding door installation":"推拉玻璃门安装","Curtains beside brick fireplace":"砖壁炉旁的窗帘","Canopy above patio doors":"庭院门上方遮雨棚","Commercial lightbox maintenance":"商业灯箱维修"});
    const photoDescriptions = {
      "Timber entry steps": "木挂板外墙旁的木台阶和两侧扶手",
      "Exterior stair tiles": "金属栏杆之间的楼梯贴砖，砖缝里夹着找平卡扣",
      "External downpipe fitting": "砖石外墙上靠近屋檐的新管道",
      "Appliance cooling assembly": "检修时露出的风扇和换热盘管",
      "Recessed shower and vanity": "浅色瓷砖、小木浴室柜和玻璃淋浴屏",
      "Appliance service compartment": "打开外壳后露出的铜盘管和其他部件",
      "Garden deck boards": "木质露台板一直铺到花园边",
      "Timber kitchen fit-out": "厨房里暖木色的地柜和橱柜",
      "Ceiling light fitting": "白色吊柜上方的圆形吸顶灯",
      "Interior stair carpentry": "踏步之间留空的楼梯和细钢扶手",
      "Sink waste fitting": "柜内连接水槽的白色排水管",
      "Open timber deck": "沿木挂板外墙铺设的新木板",
      "Compact bathroom finish": "深灰色瓷砖旁的小台上盆和玻璃淋浴间",
      "Covered patio framing": "支撑户外遮棚的木柱和斜撑",
      "Outdoor heat-pump units": "两台挂墙式室外机和外露的连接管线",
      "Finished interior walls": "大窗户周围粉刷平整的内墙",
      "Kitchen sink fitting": "窗下的不锈钢水槽和排水口",
      "Prepared shower niche": "淋浴墙板和嵌入式置物格周围密封的板缝",
      "Kitchen finishing work": "室内施工中的厨房橱柜和墙面",
      "Exterior repainting": "重新粉刷的木挂板外墙和收边线条",
      "Replacement garden shed": "院子里搭好的压型金属板储物棚",
      "Metal roof fastener": "压型金属屋面板上做了密封的固定点",
      "Wall outlet fittings": "踢脚线上方安装好的两块墙面面板",
      "Terracotta ridge detail": "陶瓦屋面刷漆后的屋脊和瓦缝特写",
      "Exterior stair framing": "木挂板房屋旁正在维修的室外楼梯",
      "Decorative steel driveway gate": "车道入口两根砖柱之间的双扇钢门",
      "Roller garage door": "砖墙门洞内安装的深色车库卷门",
      "Restored front door": "重新上漆的蓝绿色门和椭圆形装饰玻璃",
      "Perimeter drainage work": "房屋外墙脚正在铺设的碎石和排水管",
      "Living room repaint": "客厅前窗周围重新粉刷的白墙",
      "Repaired tile roof": "装有太阳能板的深色瓦屋面和收好边的屋脊",
      "Timber retaining wall": "草坪边缘的木质挡土板",
      "Timber boundary fence": "狭窄铺装通道旁的原木色围栏",
      "Pipe connection repair": "铜管和管道中间的黄铜接头",
      "Fence rail repair": "上漆木围栏背面的横向支撑木条",
      "Kitchen and island": "玻璃门旁完工的厨房岛台和木纹地板",
      "Glass bath screen": "浴缸上方安装的透明玻璃浴屏",
      "Replacement vanity": "带柜门和抽屉的白色宽浴室柜",
      "Tile and timber bathroom": "铺好瓷砖的浴室、木质洗手盆柜和玻璃淋浴屏",
      "Rangehood maintenance": "防溅板上方的不锈钢油烟机和滤网",
      "Metal garden fencing": "花园铺装区旁的镂空金属围栏",
      "Cooktop servicing": "嵌在斑点纹台面里的燃气灶和旋钮",
      "Facade and balustrade": "木栏杆旁重新处理过的外墙饰面",
      "Shower waterproofing": "淋浴区地面和墙脚接缝处的灰色防水层",
      "Roof valley flashing": "两坡瓦屋面相交处的金属排水沟",
      "Replacement metal roof": "大面积铺好的浅灰色金属屋面",
      "Shower floor preparation": "施工中的淋浴区地面、绿色墙面和检查用的水平尺",
      "Wet-area seams": "浴室墙板已安装，铺饰面前先封好板缝",
      "Shower enclosure and vanity": "完工浴室里的黑框玻璃淋浴间和白色浴室柜",
      "Metal roof patch": "旧屋面边缘下方接入的新压型屋面板",
      "Wall tile installation": "浴室墙砖铺贴时用来控制砖缝和高差的十字架与卡扣",
      "Refinished timber flooring": "沿一排窗户修复的木地板",
      "Exposed shower framing": "湿区翻修时露出的木墙架",
      "Digital door lock": "木质入户门上安装的黑色电子锁",
      "Rain gutter detail": "陶瓦屋檐下的金属天沟",
      "Refinished window frame": "从室内看向围合花园的窗框",
      "Covered deck surface": "带顶露台上暖色调的木地板",
      "Timber hallway flooring": "沿室内走廊铺好的木地板",
      "Timber-framed window": "内墙上带木框的玻璃窗洞",
      "Toilet replacement in progress": "浴室施工时拆下座圈的陶瓷坐便器",
      "Window trim painting": "抹灰外墙上的白色窗边线条",
      "Recessed lighting": "完工房间内点亮的嵌入式筒灯",
      "Cabinetry and cooker hood": "深色瓷砖防溅墙上方的木质吊柜",
      "Exterior stair landing": "木栏杆围住的深色楼梯平台板",
      "Window flyscreens": "花园旁红色收边下的外墙窗洞",
      "Shower floor tile fitting": "淋浴区周围用留缝卡铺设地砖",
      "Exterior weatherboard cladding": "花园小径旁砖基座上的白色横向外墙挂板",
      "Wall-mounted indoor unit": "白色墙面上方的冷暖空调室内机",
      "Shower membrane application": "淋浴区内涂好的红色防水层",
      "Deck joists and bearers": "架高木露台下方的搁栅和承重横梁",
      "Balcony waterproofing edge": "阳台连接处的外沿和金属泛水板",
      "Interior painting in progress": "灰墙房间里的油漆材料和地面保护层",
      "Pendant light fitting": "粉刷好的天花板下悬挂的吊灯",
      "Bathroom renovation details": "翻新浴室里的嵌入式筒灯和完工墙面",
      "Built-in wardrobe fit-out": "空房间里的衣柜滑门和敞开的收纳格",
      "Corrugated roof surface": "茂密枝叶旁的波纹屋面",
      "Tiled kitchen splashback": "小厨房里的白色橱柜和瓷砖防溅墙",
      "Interior partition work": "翻新中的走廊旁新封好板的隔墙",
      "Cornice and lining work": "裸砖墙旁的白色天花板和顶角线",
      "Corner window curtain fitting": "沿转角窗安装的落地窗帘",
      "Red tiled roof inspection": "俯看红瓦屋面上几道屋脊的交接处",
      "Timber roof framing": "从室内看到的屋顶木构架",
      "Garden block wall": "庭院矮墙转角处混凝土砌块之间的新砂浆",
      "Rotary clothesline": "围栏旁草坪上的旋转晾衣架",
      "Painted deck balustrade": "面向草坪的木露台和刷成深色的栏杆",
      "Drainage beside entry steps": "入口台阶底部旁开挖的地面和露出的石块",
      "Dryer installation": "安装中的干衣机、旁边的橱柜和电源线",
      "Green tiled shower floor": "淋浴间的绿色方形地砖和浅色墙砖",
      "Concrete driveway repair": "白色大门后混凝土车道上切开的方形区域",
      "Translucent roof panel": "从下方看到的两块压型屋面板之间的透光板",
      "External window opening": "砖外墙上打开的黑框窗",
      "Timber floorboard replacement": "维修时单独拆起的几块木地板",
      "Sliding door installation": "通往室外露台的宽幅黑框玻璃滑门",
      "Curtains beside brick fireplace": "砖砌壁炉旁的深色窗帘和木地板",
      "Canopy above patio doors": "通往露台的玻璃门上方的金属雨棚骨架",
      "Commercial lightbox maintenance": "检修中的灯箱外壳，位于临街玻璃上方"
    };
    const reverse=Object.fromEntries(Object.entries(translate).map(([a,b])=>[b,a]));
    const brands=[[`${gallery.count} PHOTOGRAPHS`,'OUR PROJECTS','我们的施工案例'],[`Browse all ${gallery.count} photos`,'Our project gallery','我们的施工相册'],['Browse project photos','Our project gallery','我们的施工相册'],['Project photography','Our project gallery','我们的施工相册']];
    const localise=()=>{
      const zh=document.documentElement.lang.startsWith('zh');const dict=zh?translate:reverse;
      host.querySelectorAll('.kf-tile span,.kf-dialog-head h3,.kf-meta,.kf-category,.kf-stage-note,.kf-browse').forEach(el=>{const key=el.textContent.trim();const brand=brands.find(row=>row.includes(key));const next=brand?brand[zh?2:1]:dict[key];if(next&&next!==el.textContent)el.textContent=next;});
      // The viewer replaces the English title and alt together for each new photo.
      const picture = host.querySelector('.kf-lightbox .kf-full');
      if (picture) {
        const title = host.querySelector('.kf-lightbox h3')?.textContent.trim();
        const description = photoDescriptions[reverse[title] || title];
        if (zh && description && picture.alt !== description) {
          picture.dataset.originalAlt = picture.alt;
          picture.alt = description;
        } else if (!zh && picture.dataset.originalAlt !== undefined) {
          if (picture.alt === description) picture.alt = picture.dataset.originalAlt;
          delete picture.dataset.originalAlt;
        }
      }
      host.querySelectorAll('[aria-label]').forEach(el=>{const key=el.getAttribute('aria-label');if(dict[key])el.setAttribute('aria-label',dict[key]);});
    };
    const galleryObserver=new MutationObserver(localise);galleryObserver.observe(host,{childList:true,subtree:true,characterData:true});
    new MutationObserver(localise).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});localise();
  }

  async function mount() {
    if (gallery) return gallery;
    const runtime = await loadRuntime();
    if (!runtime) return null;
    if (!gallery) {
      gallery = runtime.mount(host, { assetBase, offlineTextures: embedded, resolvePhotoAsset });
      window.KiwiFixProjectGallery = gallery;
      localiseGallery(gallery);
    }
    return gallery;
  }

  let failureNote;
  button?.addEventListener('click', async () => {
    if (opening) return;
    opening = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const instance = await mount();
      if (instance) {
        failureNote?.remove();
        failureNote = undefined;
        instance.openGrid();
      } else {
        if (!failureNote) {
          failureNote = document.createElement('p');
          failureNote.className = 'kf-stage-note';
          failureNote.setAttribute('role', 'status');
          button.after(failureNote);
        }
        failureNote.textContent = document.documentElement.lang.startsWith('zh')
          ? '照片暂时无法加载，请再试一次。' : 'The photos couldn’t load. Please try again.';
      }
    } finally {
      button.removeAttribute('aria-busy');
      opening = false;
    }
  });

  const visitAnchor = () => {
    if (location.hash === '#projects' || location.hash === '#projects-gallery') void mount();
  };
  window.addEventListener('hashchange', visitAnchor);
  visitAnchor();

  if (!('IntersectionObserver' in window)) {
    void mount();
    return;
  }
  if (!embedded && !saveData) {
    const prewarm = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting) || document.hidden) return;
      prewarm.disconnect();
      warm();
    }, { rootMargin: Math.round(innerHeight * 1.7) + 'px 0px' });
    prewarm.observe(host);
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    void mount();
  }, { rootMargin: saveData ? '0px' : '100% 0px' });
  observer.observe(host);
})();
