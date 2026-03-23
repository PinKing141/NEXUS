(function(global){
  var App = global.Nexus || (global.Nexus = {});
  var initialized = false;

  function getMapDoc(){
    return App.store.mapDocument;
  }

  function getCountryGroup(iso){
    var mapDoc = getMapDoc();
    return mapDoc ? mapDoc.getElementById(iso) : null;
  }

  function getCountryPaths(iso){
    var group = getCountryGroup(iso);
    return group ? Array.prototype.slice.call(group.querySelectorAll("path")) : [];
  }

  function getCountryColor(bloc){
    var risk = bloc.geoPressure > 0.5;
    return risk ? App.utils.blendHex(bloc.color, "#e74c3c", Math.min(0.45, bloc.geoPressure * 0.09)) : bloc.color;
  }

  function injectMapStyles(svgEl){
    var defs = svgEl.querySelector("defs");
    if (!defs) return;
    var styleNode = svgEl.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "style");
    styleNode.textContent = "g[id] > path { transition: fill 0.35s ease; } text { user-select: none; }";
    defs.appendChild(styleNode);
  }

  function registerCountryNames(){
    var mapDoc = getMapDoc();
    if (!mapDoc) return;
    var labels = mapDoc.querySelectorAll("text[id$='-label']");
    Array.prototype.forEach.call(labels, function(label){
      var iso = label.id.replace("-label", "");
      App.store.setCountryName(iso, label.textContent.trim());
    });
  }

  function applyBlocColors(){
    App.store.blocs.forEach(function(bloc){
      bloc.members.forEach(function(iso){
        getCountryPaths(iso).forEach(function(path){
          path.setAttribute("fill", bloc.color);
          path.setAttribute("stroke", "#1e3550");
          path.setAttribute("stroke-width", "0.35");
        });
      });
    });

    var mapDoc = getMapDoc();
    if (!mapDoc) return;
    var ocean = mapDoc.getElementById("Ocean");
    var world = mapDoc.getElementById("World");

    if (ocean) {
      ocean.setAttribute("fill", "#07101a");
      ocean.setAttribute("stroke", "none");
    }

    if (world) {
      world.setAttribute("fill", "#07101a");
    }
  }

  function updateCountryColors(){
    App.store.blocs.forEach(function(bloc){
      var fill = getCountryColor(bloc);
      bloc.members.forEach(function(iso){
        getCountryPaths(iso).forEach(function(path){
          if (!path._hovered) {
            path.setAttribute("fill", fill);
          }
        });
      });
    });
  }

  function setCountryHover(iso, hovered){
    var bloc = App.store.getBlocByCountry(iso);
    if (!bloc) return;

    getCountryPaths(iso).forEach(function(path){
      path._hovered = hovered;
      path.setAttribute("fill", hovered ? App.utils.blendHex(bloc.color, "#ffffff", 0.28) : getCountryColor(bloc));
    });
  }

  function moveTip(event){
    var tip = document.getElementById("map-tip");
    var panel = document.getElementById("map-panel");
    var bounds = panel.getBoundingClientRect();
    tip.style.left = Math.min(event.clientX - bounds.left + 14, bounds.width - 210) + "px";
    tip.style.top = Math.max(event.clientY - bounds.top - 75, 32) + "px";
  }

  function hideTip(){
    document.getElementById("map-tip").style.display = "none";
  }

  function renderCountryTip(event, iso){
    var tip = document.getElementById("map-tip");
    var bloc = App.store.getBlocByCountry(iso);
    var currency = App.utils.getCurrency(iso);
    var people = App.store.getCountryPeople(iso);
    var businesses = App.store.getCountryBusinesses(iso);
    var fxChange = bloc && bloc.prevRate ? ((bloc.rate - bloc.prevRate) / bloc.prevRate) * 100 : 0;

    tip.style.display = "block";
    moveTip(event);
    tip.innerHTML = [
      "<strong>" + App.store.getCountryName(iso) + "</strong>",
      bloc ? (bloc.flag + " " + bloc.name) : "Unassigned bloc",
      "Currency: <span style='color:var(--cyan)'>" + currency.sym + " " + currency.code + "</span>",
      "Citizens: " + people.length + " | Firms: " + businesses.length,
      bloc ? ("FX Rate: " + (bloc.rate > 100 ? bloc.rate.toFixed(1) : bloc.rate.toFixed(4)) + "/GU") : "FX Rate: n/a",
      bloc ? ((fxChange >= 0 ? "<span style='color:#e74c3c'>▼ weakening</span>" : "<span style='color:#2ecc71'>▲ strengthening</span>")) : ""
    ].join("<br>");
  }

  function bindCountryTarget(target, iso){
    if (!target) return;

    target.style.cursor = "pointer";
    target.addEventListener("mouseenter", function(event){
      setCountryHover(iso, true);
      renderCountryTip(event, iso);
    });
    target.addEventListener("mousemove", moveTip);
    target.addEventListener("mouseleave", function(){
      setCountryHover(iso, false);
      hideTip();
    });
    target.addEventListener("click", function(event){
      event.stopPropagation();
      App.store.selectCountry(iso);
      App.ui.renderSelection();
    });
  }

  function setupCountryInteractions(){
    var mapDoc = getMapDoc();
    if (!mapDoc) return;

    App.store.blocs.forEach(function(bloc){
      bloc.members.forEach(function(iso){
        bindCountryTarget(getCountryGroup(iso), iso);
        bindCountryTarget(mapDoc.getElementById(iso + "-label"), iso);
      });
    });

    mapDoc.addEventListener("click", function(event){
      var targetId = event.target && event.target.id;
      if (targetId === "World" || targetId === "Ocean") {
        App.store.clearSelection();
        App.ui.renderSelection();
      }
    });
  }

  function syncNodeLayer(){
    if (!App.store.panZoom) return;
    var nodeSvg = document.getElementById("node-svg");
    var mapContainer = document.getElementById("map-container");
    var width = mapContainer.clientWidth;
    var height = mapContainer.clientHeight;
    var pan = App.store.panZoom.getPan();
    var zoom = App.store.panZoom.getZoom();
    var viewBoxWidth = 1000 / zoom;
    var viewBoxHeight = 507.209 / zoom;
    var viewBoxX = -(pan.x / width) * viewBoxWidth;
    var viewBoxY = -(pan.y / height) * viewBoxHeight;
    nodeSvg.setAttribute("viewBox", viewBoxX + " " + viewBoxY + " " + viewBoxWidth + " " + viewBoxHeight);
  }

  function initPanZoom(objectEl){
    var panZoom = svgPanZoom(objectEl, {
      zoomEnabled:true,
      panEnabled:true,
      controlIconsEnabled:false,
      fit:true,
      center:true,
      minZoom:0.95,
      maxZoom:25,
      zoomScaleSensitivity:0.35,
      dblClickZoomEnabled:true,
      mouseWheelZoomEnabled:true,
      onZoom:syncNodeLayer,
      onPan:syncNodeLayer,
      onUpdatedCTM:syncNodeLayer
    });

    document.getElementById("zin").onclick = function(){ panZoom.zoomIn(); };
    document.getElementById("zout").onclick = function(){ panZoom.zoomOut(); };
    document.getElementById("zreset").onclick = function(){
      panZoom.resetZoom();
      panZoom.resetPan();
      syncNodeLayer();
    };

    return panZoom;
  }

  function showNodeTip(event, id){
    var person = App.store.getPerson(id);
    if (!person) return;

    var bloc = App.store.getBloc(person.blocId);
    var business = App.store.getBusiness(person.businessId);
    var currency = App.utils.getCurrency(person.countryISO);
    var tip = document.getElementById("map-tip");

    tip.style.display = "block";
    moveTip(event);
    tip.innerHTML = [
      bloc.flag + " <strong>" + person.name + "</strong>",
      App.utils.locationLabel(person, false) + " - " + currency.sym + " " + currency.code,
      business ? business.name : "No business",
      App.utils.fmtCountry(person.netWorthGU, person.countryISO),
      "<span style='color:var(--text3)'>" + App.utils.fmtGU(person.netWorthGU) + "</span>"
    ].join("<br>");
  }

  function renderNodes(){
    var nodeSvg = document.getElementById("node-svg");
    if (!nodeSvg) return;

    var html = "";
    App.store.people.forEach(function(person){
      var business = App.store.getBusiness(person.businessId);
      var radius = business ? Math.min(4.5, 1 + Math.log10(Math.max(1, business.valuationGU / 8000)) * 1.1) : 1;
      var color = App.data.STATUS_COLOR[person.status] || "#00d4ff";
      var selected = App.store.selection.type === "person" && App.store.selection.id === person.id;

      html += "<g class='pnode' data-person-id='" + person.id + "'>";
      if (person.pulse) {
        html += "<circle cx='" + person.svgX + "' cy='" + person.svgY + "' r='" + (radius + 4) + "' fill='none' stroke='" + color + "' stroke-width='0.5' opacity='0.35'></circle>";
      }
      if (selected) {
        html += "<circle cx='" + person.svgX + "' cy='" + person.svgY + "' r='" + (radius + 3) + "' fill='none' stroke='" + color + "' stroke-width='0.8'></circle>";
      }
      html += "<circle cx='" + person.svgX + "' cy='" + person.svgY + "' r='" + radius + "' fill='" + color + "' opacity='" + (selected ? 1 : 0.85) + "'></circle>";
      html += "<text x='" + (person.svgX + radius + 1) + "' y='" + (person.svgY + 2) + "' font-family='Share Tech Mono, monospace' font-size='3.5' fill='#5a7a9a'>" + person.name.split(" ")[0] + "</text>";
      html += "</g>";
    });

    nodeSvg.innerHTML = html;
    Array.prototype.forEach.call(nodeSvg.querySelectorAll(".pnode"), function(node){
      var id = node.getAttribute("data-person-id");
      node.addEventListener("click", function(event){
        event.stopPropagation();
        App.store.selectPerson(id);
        App.ui.renderSelection();
      });
      node.addEventListener("mouseenter", function(event){
        showNodeTip(event, id);
      });
      node.addEventListener("mouseleave", hideTip);
    });
  }

  function init(){
    return new Promise(function(resolve, reject){
      var objectEl = document.getElementById("world-map-object");
      if (!objectEl) {
        reject(new Error("Map object not found."));
        return;
      }

      function completeInit(){
        var mapDoc = objectEl.contentDocument;
        if (!mapDoc || !mapDoc.documentElement) {
          reject(new Error("World map document was not available."));
          return;
        }

        var svgEl = mapDoc.documentElement;
        injectMapStyles(svgEl);
        App.store.updateMapRefs(objectEl, svgEl, mapDoc, null);
        registerCountryNames();
        var panZoom = initPanZoom(objectEl);
        App.store.updateMapRefs(objectEl, svgEl, mapDoc, panZoom);
        applyBlocColors();
        setupCountryInteractions();
        syncNodeLayer();

        if (!initialized) {
          window.addEventListener("resize", function(){
            if (App.store.panZoom) {
              App.store.panZoom.resize();
              syncNodeLayer();
            }
          });
          initialized = true;
        }

        resolve();
      }

      if (objectEl.contentDocument && objectEl.contentDocument.documentElement) {
        completeInit();
        return;
      }

      objectEl.addEventListener("load", completeInit, { once:true });
      objectEl.addEventListener("error", function(){
        reject(new Error("Failed to load world map asset."));
      }, { once:true });
    });
  }

  App.map = {
    init:init,
    applyBlocColors:applyBlocColors,
    updateCountryColors:updateCountryColors,
    renderNodes:renderNodes,
    syncNodeLayer:syncNodeLayer,
    hideTip:hideTip,
    moveTip:moveTip
  };
})(window);
