(function(global){
  var App = global.Nexus || (global.Nexus = {});

  function rand(min, max){
    return Math.random() * (max - min) + min;
  }

  function randInt(min, max){
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(items){
    return items[Math.floor(Math.random() * items.length)];
  }

  function fmtDay(day){
    return "Y" + (Math.floor(day / 360) + 1) + " Q" + (Math.floor((day % 360) / 90) + 1);
  }

  function blendHex(first, second, ratio){
    function parseColor(value){
      var raw = parseInt(value.replace("#", "").padStart(6, "0"), 16);
      return [(raw >> 16) & 255, (raw >> 8) & 255, raw & 255];
    }

    var a = parseColor(first);
    var b = parseColor(second);

    return "#" + [0, 1, 2].map(function(index){
      return Math.round(a[index] * (1 - ratio) + b[index] * ratio).toString(16).padStart(2, "0");
    }).join("");
  }

  function latLngToSVG(lat, lng){
    var x = (lng + 180) / 360 * 1000;
    var y = (90 - lat) / 180 * 507.209;
    return {
      x: Math.max(0, Math.min(1000, x)),
      y: Math.max(0, Math.min(507.209, y))
    };
  }

  function getCurrency(iso){
    return App.data.CURRENCY_MAP[iso] || { code:"USD", name:"USD", sym:"$" };
  }

  function compactMoney(value, prefix){
    if (value >= 1e12) return prefix + (value / 1e12).toFixed(1) + "T";
    if (value >= 1e9) return prefix + (value / 1e9).toFixed(1) + "B";
    if (value >= 1e6) return prefix + (value / 1e6).toFixed(1) + "M";
    if (value >= 1e3) return prefix + (value / 1e3).toFixed(0) + "K";
    return prefix + value.toFixed(0);
  }

  function fmtCountry(gu, iso){
    var currency = getCurrency(iso);
    var bloc = App.store ? App.store.getBlocByCountry(iso) : null;
    return compactMoney(gu * (bloc ? bloc.rate : 1), currency.sym);
  }

  function fmtL(gu, bloc){
    return compactMoney(gu * bloc.rate, bloc.symbol);
  }

  function fmtGU(gu){
    return compactMoney(gu, "GU ");
  }

  function locationLabel(person, compact){
    if (person.countryISO === "US" && person.state) {
      var stateName = App.data.US_STATE_NAMES[person.state] || person.state;
      return compact ? (stateName + ", US") : (stateName + ", United States");
    }
    return App.store.getCountryName(person.countryISO);
  }

  App.utils = {
    rand:rand,
    randInt:randInt,
    pick:pick,
    fmtDay:fmtDay,
    blendHex:blendHex,
    latLngToSVG:latLngToSVG,
    getCurrency:getCurrency,
    fmtCountry:fmtCountry,
    fmtL:fmtL,
    fmtGU:fmtGU,
    locationLabel:locationLabel
  };
})(window);
