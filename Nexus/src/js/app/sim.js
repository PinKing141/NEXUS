(function(global){
  var App = global.Nexus || (global.Nexus = {});
  var lastFrameTime = performance.now();

  function getStatus(person){
    var business = App.store.getBusiness(person.businessId);
    if (!business) return "starting";
    if (business.profitGU > business.revenueGU * 0.2) return "thriving";
    if (business.profitGU > 0) return "growing";
    if (business.profitGU < -business.revenueGU * 0.1) return "struggling";
    return "growing";
  }

  function updateBlocGdp(){
    App.store.blocs.forEach(function(bloc){
      bloc.gdp = App.store.businesses.filter(function(business){
        return business.blocId === bloc.id;
      }).reduce(function(sum, business){
        return sum + business.revenueGU;
      }, 0);
    });
  }

  function updateForex(){
    var avg = App.store.blocs.reduce(function(sum, bloc){
      return sum + bloc.gdp;
    }, 0) / App.store.blocs.length || 1;

    App.store.blocs.forEach(function(bloc){
      var ratio;
      var pressure;
      var defaultRisk;
      var noise;
      var appreciation;

      bloc.prevRate = bloc.rate;
      ratio = bloc.gdp / avg;
      pressure = 1 - bloc.geoPressure * 0.04;
      defaultRisk = 1 - bloc.defaultRisk * 0.15;
      noise = 1 + (Math.random() - 0.5) * 0.007;
      appreciation = ratio > 1 ? -0.0015 * (ratio - 1) : 0.002 * (1 - ratio);

      bloc.rate = bloc.rate * (1 + appreciation) * pressure * defaultRisk * noise;
      bloc.rate = Math.max(bloc.baseRate * 0.4, Math.min(bloc.baseRate * 2.8, bloc.rate));
      bloc.rateHistory.push(bloc.rate);
      if (bloc.rateHistory.length > 60) {
        bloc.rateHistory.shift();
      }
      bloc.geoPressure = Math.max(0, bloc.geoPressure - 0.07);
      bloc.defaultRisk = Math.max(0, bloc.defaultRisk - 0.04);
    });
  }

  function getSpawnPos(iso){
    if (iso === "US") {
      var stateCode = App.utils.pick(App.data.US_STATE_CODES);
      var centroid = App.data.US_STATE_CENTROIDS[stateCode];
      return {
        pos: App.utils.latLngToSVG(centroid[0] + App.utils.rand(-0.8, 0.8), centroid[1] + App.utils.rand(-1, 1)),
        iso:"US",
        state:stateCode
      };
    }

    if (App.data.CENTROIDS[iso]) {
      var pair = App.data.CENTROIDS[iso];
      return {
        pos: App.utils.latLngToSVG(pair[0] + App.utils.rand(-2.5, 2.5), pair[1] + App.utils.rand(-2.5, 2.5)),
        iso:iso,
        state:null
      };
    }

    return {
      pos: App.utils.latLngToSVG(App.utils.rand(10, 60), App.utils.rand(-20, 120)),
      iso:iso,
      state:null
    };
  }

  function pickCountryFromBloc(blocId){
    var bloc = App.store.getBloc(blocId);
    var weights = {
      US:8,CN:8,IN:8,BR:6,RU:5,AU:4,CA:4,DE:3,FR:3,GB:3,
      NG:3,ZA:3,MX:3,AR:3,EG:3,JP:4,KR:2,ID:3,SA:2
    };
    var pool = [];

    bloc.members.forEach(function(iso){
      var count = weights[iso] || 1;
      for (var i = 0; i < count; i += 1) {
        pool.push(iso);
      }
    });

    return App.utils.pick(pool);
  }

  function genPerson(blocId){
    var bloc = App.store.getBloc(blocId) || App.utils.pick(App.store.blocs);
    var names = App.data.NAMES[bloc.id];
    var iso = pickCountryFromBloc(bloc.id);
    var spawn = getSpawnPos(iso);

    return {
      id:Math.random().toString(36).slice(2),
      name:App.utils.pick(names[0]) + " " + App.utils.pick(names[1]),
      blocId:bloc.id,
      countryISO:iso,
      state:spawn.state,
      age:App.utils.randInt(22, 55),
      traits:[App.utils.pick(App.data.TRAITS), App.utils.pick(App.data.TRAITS)].filter(function(trait, index, array){
        return array.indexOf(trait) === index;
      }),
      netWorthGU:App.utils.rand(2000, 70000),
      businessId:null,
      status:"starting",
      svgX:spawn.pos.x,
      svgY:spawn.pos.y,
      pulse:0
    };
  }

  function genBiz(ownerId, blocId, countryISO){
    var bloc = App.store.getBloc(blocId);
    var surnames = App.data.NAMES[bloc.id][1];
    return {
      id:Math.random().toString(36).slice(2),
      name:App.utils.pick(surnames) + " " + App.utils.pick(App.data.BIZ_SFX),
      industry:App.utils.pick(App.data.INDUSTRIES),
      ownerId:ownerId,
      blocId:blocId,
      countryISO:countryISO,
      revenueGU:App.utils.rand(20000, 200000),
      profitGU:0,
      valuationGU:0,
      employees:App.utils.randInt(1, 12),
      stage:"startup",
      age:0,
      revenueHistory:[]
    };
  }

  function initSim(){
    App.store.blocs.forEach(function(bloc){
      for (var i = 0; i < App.utils.randInt(3, 5); i += 1) {
        var person = genPerson(bloc.id);
        App.store.people.push(person);
        if (Math.random() > 0.25) {
          var business = genBiz(person.id, bloc.id, person.countryISO);
          business.profitGU = business.revenueGU * App.utils.rand(-0.05, 0.25);
          business.valuationGU = business.revenueGU * App.utils.rand(1.5, 4);
          business.revenueHistory = Array.from({ length:8 }, function(){
            return business.revenueGU * App.utils.rand(0.8, 1.2);
          });
          App.store.businesses.push(business);
          person.businessId = business.id;
        }
        person.status = getStatus(person);
      }
    });

    updateBlocGdp();
    App.ui.addNews("market", "NEXUS initialized with country selection, full country names, and U.S. state-level tracking.");
  }

  function randomEvent(){
    var type = App.utils.pick(["tradeWar","tariff","default","boom","ipo","scandal","hire"]);
    var bloc = App.utils.pick(App.store.blocs);
    var otherBloc = App.utils.pick(App.store.blocs.filter(function(item){ return item.id !== bloc.id; }));

    if (type === "tradeWar") {
      bloc.geoPressure += App.utils.rand(1, 3);
      otherBloc.geoPressure += App.utils.rand(0.5, 2);
      App.ui.addNews("tariff", "TRADE WAR: " + bloc.flag + bloc.name + " vs " + otherBloc.flag + otherBloc.name + ". Currency pressure is rising.");
      return;
    }

    if (type === "tariff") {
      bloc.geoPressure += App.utils.rand(0.5, 2);
      App.ui.addNews("tariff", "TARIFF: " + bloc.flag + " " + bloc.name + " imposed new import duties. " + bloc.currency + " is under pressure.");
      return;
    }

    if (type === "default") {
      bloc.defaultRisk += App.utils.rand(1, 3);
      bloc.geoPressure += 2;
      App.store.businesses.filter(function(business){ return business.blocId === bloc.id; }).forEach(function(business){
        business.revenueGU *= App.utils.rand(0.7, 0.85);
      });
      App.ui.addNews("default", "DEBT CRISIS: " + bloc.flag + " " + bloc.name + " is sliding. " + bloc.currency + " is falling fast.");
      return;
    }

    if (type === "boom") {
      App.store.businesses.filter(function(business){ return business.blocId === bloc.id; }).forEach(function(business){
        business.revenueGU *= App.utils.rand(1.1, 1.3);
      });
      App.ui.addNews("market", "BOOM: " + bloc.flag + " " + bloc.name + " posted record growth. " + bloc.currency + " is surging.");
      return;
    }

    if (type === "ipo") {
      var ipoBusiness = App.utils.pick(App.store.businesses.filter(function(business){ return business.blocId === bloc.id; }));
      if (ipoBusiness) {
        ipoBusiness.valuationGU *= App.utils.rand(2, 5);
        var owner = App.store.getPerson(ipoBusiness.ownerId);
        if (owner) {
          owner.netWorthGU += ipoBusiness.valuationGU * App.utils.rand(0.1, 0.3);
          owner.pulse = 1;
        }
        App.ui.addNews("ipo", bloc.flag + " <strong>" + ipoBusiness.name + "</strong> IPO at " + App.utils.fmtL(ipoBusiness.valuationGU, bloc) + ".");
      }
      return;
    }

    if (type === "scandal") {
      var scandalBusiness = App.utils.pick(App.store.businesses.filter(function(business){ return business.blocId === bloc.id; }));
      if (scandalBusiness) {
        scandalBusiness.revenueGU *= App.utils.rand(0.65, 0.85);
        App.ui.addNews("scandal", bloc.flag + " <strong>" + scandalBusiness.name + "</strong> was hit by scandal. Revenue collapsed.");
      }
      return;
    }

    if (type === "hire") {
      var hireBusiness = App.utils.pick(App.store.businesses.filter(function(business){ return business.blocId === bloc.id; }));
      if (hireBusiness) {
        var hires = App.utils.randInt(5, 25);
        hireBusiness.employees += hires;
        App.ui.addNews("hire", bloc.flag + " <strong>" + hireBusiness.name + "</strong> added " + hires + " new hires.");
      }
    }
  }

  function simTick(){
    App.store.simDay += 3;

    updateBlocGdp();
    App.store.blocs.forEach(function(bloc){
      App.store.econHist[bloc.id].push(bloc.gdp);
      if (App.store.econHist[bloc.id].length > 60) {
        App.store.econHist[bloc.id].shift();
      }
    });

    updateForex();

    App.store.people.forEach(function(person){
      var bloc = App.store.getBloc(person.blocId);
      var business = App.store.getBusiness(person.businessId);

      if (!business) {
        if (Math.random() < 0.065) {
          var newBusiness = genBiz(person.id, person.blocId, person.countryISO);
          newBusiness.profitGU = newBusiness.revenueGU * App.utils.rand(-0.05, 0.25);
          newBusiness.valuationGU = newBusiness.revenueGU * App.utils.rand(1.5, 4);
          newBusiness.revenueHistory = Array.from({ length:8 }, function(){
            return newBusiness.revenueGU * App.utils.rand(0.8, 1.2);
          });
          App.store.businesses.push(newBusiness);
          person.businessId = newBusiness.id;
          person.pulse = 1;
          App.ui.addNews("launch", "<strong>" + person.name + "</strong> " + bloc.flag + " launched <strong>" + newBusiness.name + "</strong> in " + newBusiness.industry + ".");
        } else {
          person.netWorthGU += App.utils.rand(-100, 700);
        }
      } else {
        var growthFactor = person.traits.indexOf("Visionary") !== -1 ? 1.3 : (person.traits.indexOf("Conservative") !== -1 ? 0.85 : 1.0);
        var geoDrag = 1 - bloc.geoPressure * 0.025;

        business.revenueGU *= (1 + App.utils.rand(-0.14, 0.19) * 0.3 * growthFactor * geoDrag);
        business.profitGU = business.revenueGU * App.utils.rand(-0.15, 0.35) * growthFactor * geoDrag;
        business.valuationGU = business.revenueGU * App.utils.rand(1.5, 6);
        business.age += 1;
        business.revenueHistory.push(business.revenueGU);
        if (business.revenueHistory.length > 20) {
          business.revenueHistory.shift();
        }

        if (business.profitGU > 0) {
          person.netWorthGU += business.profitGU * App.utils.rand(0.1, 0.4);
          business.employees = Math.min(2000, business.employees + (Math.random() < 0.2 ? App.utils.randInt(1, 3) : 0));
        } else {
          person.netWorthGU += business.profitGU * 0.1;
          business.employees = Math.max(1, business.employees - (Math.random() < 0.2 ? 1 : 0));
        }

        if (business.age > 4 && business.stage === "startup") business.stage = "growth";
        if (business.age > 12 && business.stage === "growth") business.stage = "established";
        if (business.profitGU < -business.revenueGU * 0.2 && business.stage === "established") business.stage = "declining";

        if (person.netWorthGU < -4000 && Math.random() < 0.2) {
          App.ui.addNews("bankruptcy", "<strong>" + person.name + "</strong> " + bloc.flag + " - <strong>" + business.name + "</strong> went bankrupt.");
          App.store.businesses = App.store.businesses.filter(function(item){ return item.id !== business.id; });
          person.businessId = null;
          person.netWorthGU = App.utils.rand(800, 4000);
          person.status = "starting";
          person.pulse = 1;
          return;
        }

        person.status = getStatus(person);
      }

      person.netWorthGU = Math.max(100, person.netWorthGU);
      person.age += 1 / 120;
      person.pulse = Math.random() < 0.08 ? 1 : 0;
    });

    if (Math.random() < 0.11) {
      randomEvent();
    }

    if (Math.random() < 0.06) {
      var first = App.utils.pick(App.store.people.filter(function(person){ return person.businessId; }));
      var second = App.utils.pick(App.store.people.filter(function(person){
        return person.businessId && first && person.blocId !== first.blocId;
      }));
      if (first && second) {
        var value = App.utils.rand(40000, 600000);
        var firstBloc = App.store.getBloc(first.blocId);
        var secondBloc = App.store.getBloc(second.blocId);
        App.ui.addNews("deal", firstBloc.flag + "x" + secondBloc.flag + " <strong>" + first.name + "</strong> & <strong>" + second.name + "</strong> closed " + App.utils.fmtGU(value) + ".");
        first.netWorthGU += value * 0.04;
        second.netWorthGU += value * 0.04;
      }
    }

    if (App.store.people.length < 50 && Math.random() < 0.035) {
      var nextBloc = App.utils.pick(App.store.blocs);
      var arrival = genPerson(nextBloc.id);
      App.store.people.push(arrival);
      App.ui.addNews("launch", nextBloc.flag + " <strong>" + arrival.name + "</strong> arrived with " + App.utils.fmtCountry(arrival.netWorthGU, arrival.countryISO) + ".");
    }

    updateBlocGdp();
    App.ui.renderAll();
    App.map.updateCountryColors();
  }

  function loop(now){
    var delta = now - lastFrameTime;
    lastFrameTime = now;
    App.store.accumulator += delta * App.store.simSpeed;

    if (App.store.accumulator >= App.data.TICK_MS) {
      App.store.accumulator = 0;
      simTick();
    }

    requestAnimationFrame(loop);
  }

  function start(){
    requestAnimationFrame(loop);
  }

  App.sim = {
    initSim:initSim,
    start:start
  };
})(window);
