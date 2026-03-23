(function(global){
  var App = global.Nexus || (global.Nexus = {});

  function renderEmptyInspector(){
    document.getElementById("dc").innerHTML =
      "<div class='empty'><div class='big'>O</div><div>Click any citizen<br>or country to inspect</div></div>";
  }

  function renderPeopleList(){
    var html = App.store.people.map(function(person){
      var bloc = App.store.getBloc(person.blocId);
      var business = App.store.getBusiness(person.businessId);
      var currency = App.utils.getCurrency(person.countryISO);
      var selected = App.store.selection.type === "person" && App.store.selection.id === person.id;
      return [
        "<div class='pr " + (selected ? "sel" : "") + "' data-person-id='" + person.id + "'>",
        "<div class='prn'><span>" + bloc.flag + " " + person.name + "</span><span class='st s-" + person.status + "'>" + person.status + "</span></div>",
        "<div class='prb'>" + App.utils.locationLabel(person, true) + " - " + currency.sym + " " + currency.code + (business ? " - " + business.name : "") + "</div>",
        "<div class='prw " + (person.netWorthGU >= 0 ? "wp" : "wn") + "'>" + App.utils.fmtCountry(person.netWorthGU, person.countryISO) + "</div>",
        "</div>"
      ].join("");
    }).join("");

    document.getElementById("plist").innerHTML = html;
  }

  function renderPersonDetail(person){
    var el = document.getElementById("dc");
    var bloc = App.store.getBloc(person.blocId);
    var business = App.store.getBusiness(person.businessId);
    var currency = App.utils.getCurrency(person.countryISO);
    var location = App.utils.locationLabel(person, false);
    var fxChange = bloc.prevRate ? ((bloc.rate - bloc.prevRate) / bloc.prevRate) * 100 : 0;
    var fxDir = fxChange >= 0 ? "d" : "u";

    el.innerHTML = [
      "<div class='cban' style='background:" + bloc.color + ";border:1px solid " + bloc.label + "40'>",
      "<div class='cflag'>" + bloc.flag + "</div>",
      "<div class='cinfo'>",
      "<div class='cname2' style='color:" + bloc.label + "'>" + location + "</div>",
      "<div class='cfx'>" + currency.sym + " " + currency.code + " - " + currency.name +
      " <span class='fbadge fb" + fxDir + "'>" + (fxDir === "u" ? "▲ APPR." : "▼ DEPR.") + "</span></div>",
      "</div></div>",
      "<div><div class='dname'>" + person.name + "</div><div class='dtitle'>AGE " + Math.floor(person.age) + " - " + person.traits.join(" - ") + "</div></div>",
      "<div class='sg'>",
      "<div class='sbox'><div class='sl'>Net Worth (" + currency.code + ")</div><div class='sv " + (person.netWorthGU > 30000 ? "g" : person.netWorthGU > 0 ? "a" : "r") + "'>" + App.utils.fmtCountry(person.netWorthGU, person.countryISO) + "</div></div>",
      "<div class='sbox'><div class='sl'>Net Worth (GU)</div><div class='sv c'>" + App.utils.fmtGU(person.netWorthGU) + "</div></div>",
      "</div>",
      "<div class='sg'>",
      "<div class='sbox'><div class='sl'>Bloc GDP</div><div class='sv b'>" + App.utils.fmtL(bloc.gdp, bloc) + "</div></div>",
      "<div class='sbox'><div class='sl'>Geo Pressure</div><div class='sv " + (bloc.geoPressure > 1 ? "r" : "g") + "'>" + bloc.geoPressure.toFixed(1) + "</div></div>",
      "</div>",
      "<div class='traits'>" + person.traits.map(function(trait){ return "<span class='trait'>" + trait + "</span>"; }).join("") + "</div>",
      business ? renderBusinessCard(business, person.countryISO, currency, bloc) : "<div class='bc' style='text-align:center;color:var(--text3);font-family:var(--mono);font-size:9px;padding:14px;'>No business yet</div>"
    ].join("");

    if (business && business.revenueHistory.length > 1) {
      drawLine(document.getElementById("rch"), business.revenueHistory, "#f5a623");
    }
    if (bloc.rateHistory.length > 1) {
      drawLine(document.getElementById("fch"), bloc.rateHistory.map(function(rate){ return 1 / rate; }), bloc.label);
    }
  }

  function renderBusinessCard(business, countryISO, currency, bloc){
    return [
      "<div class='bc'>",
      "<div class='bcn'>> " + business.name + "</div>",
      "<div class='bci'>" + business.industry + " - " + business.stage.toUpperCase() + " - " + currency.sym + " " + currency.code + "</div>",
      "<div class='brow'>Revenue<span>" + App.utils.fmtCountry(business.revenueGU, countryISO) + "/yr</span></div>",
      "<div class='brow'>Revenue (GU)<span>" + App.utils.fmtGU(business.revenueGU) + "</span></div>",
      "<div class='brow'>Profit<span style='color:" + (business.profitGU >= 0 ? "var(--green)" : "var(--red)") + "'>" + App.utils.fmtCountry(business.profitGU, countryISO) + "</span></div>",
      "<div class='brow'>Valuation<span>" + App.utils.fmtCountry(business.valuationGU, countryISO) + "</span></div>",
      "<div class='brow'>Employees<span>" + business.employees + "</span></div>",
      "</div>",
      "<div class='mc'><div class='mcl'>Revenue History</div><canvas id='rch' height='50'></canvas></div>",
      "<div class='mc'><div class='mcl'>" + bloc.currency + " Strength</div><canvas id='fch' height='50'></canvas></div>"
    ].join("");
  }

  function renderCountryDetail(iso){
    var el = document.getElementById("dc");
    var bloc = App.store.getBlocByCountry(iso);
    var currency = App.utils.getCurrency(iso);
    var people = App.store.getCountryPeople(iso);
    var businesses = App.store.getCountryBusinesses(iso);
    var richest = App.store.getCountryRichestPerson(iso);
    var topBusiness = App.store.getCountryTopBusiness(iso);
    var stateDirectory = "";

    if (iso === "US") {
      stateDirectory = [
        "<div class='mc'>",
        "<div class='mcl'>United States State Directory</div>",
        "<div class='state-list'>",
        App.store.getUSStateActivity().map(function(entry){
          var active = entry.people > 0 || entry.businesses > 0;
          return "<div class='state-row " + (active ? "active" : "") + "'><span class='state-name'>" + entry.name + "</span><span class='state-meta'>" + entry.people + " people | " + entry.businesses + " firms</span></div>";
        }).join(""),
        "</div></div>"
      ].join("");
    }

    el.innerHTML = [
      "<div class='cban' style='background:" + bloc.color + ";border:1px solid " + bloc.label + "40'>",
      "<div class='cflag'>" + bloc.flag + "</div>",
      "<div class='cinfo'>",
      "<div class='cname2' style='color:" + bloc.label + "'>" + App.store.getCountryName(iso) + "</div>",
      "<div class='cfx'>" + iso + " - " + currency.sym + " " + currency.code + " - " + currency.name + "</div>",
      "</div></div>",
      "<div class='sg'>",
      "<div class='sbox'><div class='sl'>Active Citizens</div><div class='sv c'>" + people.length + "</div></div>",
      "<div class='sbox'><div class='sl'>Businesses</div><div class='sv b'>" + businesses.length + "</div></div>",
      "</div>",
      "<div class='sg'>",
      "<div class='sbox'><div class='sl'>Bloc GDP</div><div class='sv g'>" + App.utils.fmtL(bloc.gdp, bloc) + "</div></div>",
      "<div class='sbox'><div class='sl'>Geo Pressure</div><div class='sv " + (bloc.geoPressure > 1 ? "r" : "a") + "'>" + bloc.geoPressure.toFixed(1) + "</div></div>",
      "</div>",
      "<div class='bc'>",
      "<div class='bcn'>Country Snapshot</div>",
      "<div class='country-note'>" + (richest ? ("Richest citizen: <strong>" + richest.name + "</strong> (" + App.utils.fmtCountry(richest.netWorthGU, iso) + ")") : "No active citizens in this country yet.") + "</div>",
      "<div class='country-note'>" + (topBusiness ? ("Top business: <strong>" + topBusiness.name + "</strong> (" + App.utils.fmtCountry(topBusiness.valuationGU, iso) + ")") : "No businesses are currently operating from this country.") + "</div>",
      "</div>",
      stateDirectory
    ].join("");
  }

  function renderInspector(){
    if (!App.store.selection.type) {
      renderEmptyInspector();
      return;
    }

    if (App.store.selection.type === "person") {
      var person = App.store.getPerson(App.store.selection.id);
      if (!person) {
        App.store.clearSelection();
        renderEmptyInspector();
        return;
      }
      renderPersonDetail(person);
      return;
    }

    if (App.store.selection.type === "country") {
      renderCountryDetail(App.store.selection.id);
    }
  }

  function updateTopBar(){
    var totalGdp = App.store.blocs.reduce(function(sum, bloc){ return sum + bloc.gdp; }, 0);
    document.getElementById("gv").textContent = App.utils.fmtGU(totalGdp);
    document.getElementById("fv").textContent = App.store.businesses.length;
    document.getElementById("pv").textContent = App.store.people.length;
    document.getElementById("ct").textContent = App.utils.fmtDay(App.store.simDay);
    document.getElementById("cy").textContent = "DAY " + App.store.simDay;
  }

  function updateFxBar(){
    document.getElementById("fxbar").innerHTML = App.store.blocs.map(function(bloc){
      var change = bloc.prevRate ? ((bloc.rate - bloc.prevRate) / bloc.prevRate) * 100 : 0;
      var className = change >= 0 ? "fxdn" : "fxup";
      var arrow = change >= 0 ? "▼" : "▲";
      var displayRate = bloc.rate > 100 ? bloc.rate.toFixed(1) : bloc.rate.toFixed(4);
      return "<span class='fx'><span class='fxl'>" + bloc.flag + " " + bloc.currency + "/GU</span><span class='fxr'>" + displayRate + "</span><span class='" + className + "'>" + arrow + Math.abs(change).toFixed(2) + "%</span></span>";
    }).join("");
  }

  function updateTicker(){
    App.store.businesses.forEach(function(business){
      var previous = App.store.tickerData[business.id] ? App.store.tickerData[business.id].val : business.valuationGU;
      var bloc = App.store.getBloc(business.blocId);
      App.store.tickerData[business.id] = {
        name:business.name.split(" ")[0].slice(0, 4).toUpperCase(),
        val:business.valuationGU,
        local:App.utils.fmtCountry(business.valuationGU, business.countryISO || "US"),
        chg:((business.valuationGU - previous) / previous) * 100,
        flag:bloc.flag
      };
    });

    var items = Object.keys(App.store.tickerData).map(function(id){
      return App.store.tickerData[id];
    }).slice(0, 18);

    document.getElementById("ticker-inner").innerHTML = items.length ? items.concat(items).map(function(item){
      return "<span class='ti'><span class='tf'>" + item.flag + "</span><span class='tn'>" + item.name + "</span><span class='tv'>" + item.local + "</span><span class='" + (item.chg >= 0 ? "tup" : "tdn") + "'>" + (item.chg >= 0 ? "▲" : "▼") + Math.abs(item.chg).toFixed(1) + "%</span></span>";
    }).join("") : "";
  }

  function addNews(type, text){
    App.store.newsItems.unshift({ type:type, text:text, time:App.utils.fmtDay(App.store.simDay) });
    if (App.store.newsItems.length > 100) {
      App.store.newsItems.pop();
    }

    document.getElementById("ns").innerHTML = App.store.newsItems.map(function(item){
      return "<div class='ni'><span class='nt'>" + item.time + "</span><span class='ntag tag-" + item.type + "'>" + item.type.toUpperCase() + "</span><span class='ntxt'>" + item.text + "</span></div>";
    }).join("");
  }

  function drawLine(canvas, data, color){
    if (!canvas || data.length < 2) return;

    var width = canvas.offsetWidth || 240;
    var height = 50;
    canvas.width = width;
    canvas.height = height;

    var context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);

    var min = Math.min.apply(null, data) * 0.95;
    var max = Math.max.apply(null, data) * 1.05;
    var scaleX = width / (data.length - 1);
    var scaleY = height / (max - min || 1);

    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.shadowColor = color;
    context.shadowBlur = 4;

    data.forEach(function(value, index){
      var x = index * scaleX;
      var y = height - (value - min) * scaleY;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });

    context.stroke();
    context.shadowBlur = 0;
    context.lineTo((data.length - 1) * scaleX, height);
    context.lineTo(0, height);
    context.closePath();
    context.fillStyle = color + "18";
    context.fill();
  }

  function renderTabs(){
    document.getElementById("ctabs").innerHTML = App.store.blocs.map(function(bloc){
      return "<button class='ctab " + (App.store.selectedBlocId === bloc.id ? "act" : "") + "' data-bloc-id='" + bloc.id + "'>" + bloc.flag + " " + bloc.currency + "</button>";
    }).join("");
  }

  function renderEconChart(){
    var canvas = document.getElementById("econ-canvas");
    var width = canvas.offsetWidth || 275;
    var height = canvas.offsetHeight || 136;
    var bloc = App.store.getBloc(App.store.selectedBlocId);
    var data = bloc ? App.store.econHist[bloc.id] : null;

    canvas.width = width;
    canvas.height = height;

    var context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    if (!bloc || !data || data.length < 2) return;

    var padding = { t:14, b:8, l:4, r:4 };
    var chartWidth = width - padding.l - padding.r;
    var chartHeight = height - padding.t - padding.b;
    var min = Math.min.apply(null, data) * 0.9;
    var max = Math.max.apply(null, data) * 1.1;
    var scaleX = chartWidth / (data.length - 1);
    var scaleY = chartHeight / (max - min || 1);

    context.strokeStyle = "#0d1a27";
    context.lineWidth = 1;
    for (var i = 0; i <= 3; i += 1) {
      var gridY = padding.t + i * (chartHeight / 3);
      context.beginPath();
      context.moveTo(padding.l, gridY);
      context.lineTo(padding.l + chartWidth, gridY);
      context.stroke();
    }

    context.beginPath();
    context.strokeStyle = bloc.label;
    context.lineWidth = 2;
    context.shadowColor = bloc.label;
    context.shadowBlur = 5;

    data.forEach(function(value, index){
      var x = padding.l + index * scaleX;
      var y = padding.t + chartHeight - (value - min) * scaleY;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });

    context.stroke();
    context.shadowBlur = 0;
    context.lineTo(padding.l + (data.length - 1) * scaleX, padding.t + chartHeight);
    context.lineTo(padding.l, padding.t + chartHeight);
    context.closePath();
    context.fillStyle = bloc.label + "15";
    context.fill();
    context.fillStyle = bloc.label;
    context.font = "8px Share Tech Mono";
    context.fillText(bloc.flag + " " + bloc.name + " GDP (" + bloc.currency + ")", padding.l + 2, padding.t - 2);
  }

  function renderLegend(){
    document.getElementById("map-legend").innerHTML = [
      { c:"#2ecc71", l:"Thriving" },
      { c:"#3498db", l:"Growing" },
      { c:"#f5a623", l:"Struggling" },
      { c:"#e74c3c", l:"Bankrupt" },
      { c:"#00d4ff", l:"Starting" }
    ].map(function(item){
      return "<div class='leg'><div class='ld' style='background:" + item.c + "'></div>" + item.l + "</div>";
    }).join("");
  }

  function renderSelection(){
    renderPeopleList();
    renderInspector();
    renderTabs();
    renderEconChart();
    App.map.renderNodes();
  }

  function renderAll(){
    updateTopBar();
    updateFxBar();
    updateTicker();
    renderLegend();
    renderSelection();
  }

  function initUI(){
    document.getElementById("plist").addEventListener("click", function(event){
      var row = event.target.closest(".pr");
      if (!row) return;
      App.store.selectPerson(row.getAttribute("data-person-id"));
      renderSelection();
    });

    document.getElementById("ctabs").addEventListener("click", function(event){
      var button = event.target.closest(".ctab");
      if (!button) return;
      App.store.setSelectedBloc(button.getAttribute("data-bloc-id"));
      renderTabs();
      renderEconChart();
    });

    document.getElementById("spd-ctrl").addEventListener("click", function(event){
      var button = event.target.closest(".sb");
      if (!button) return;
      App.store.setSimSpeed(Number(button.getAttribute("data-speed")));
      Array.prototype.forEach.call(document.querySelectorAll(".sb"), function(node){
        node.classList.remove("act");
      });
      button.classList.add("act");
    });
  }

  App.ui = {
    initUI:initUI,
    renderAll:renderAll,
    renderSelection:renderSelection,
    renderInspector:renderInspector,
    updateTopBar:updateTopBar,
    updateFxBar:updateFxBar,
    updateTicker:updateTicker,
    addNews:addNews,
    renderLegend:renderLegend,
    renderEconChart:renderEconChart
  };
})(window);
