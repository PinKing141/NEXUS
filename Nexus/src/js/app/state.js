(function(global){
  var App = global.Nexus || (global.Nexus = {});

  var store = {
    blocs: [],
    isoToBloc: {},
    people: [],
    businesses: [],
    newsItems: [],
    econHist: {},
    tickerData: {},
    selectedBlocId: "NA",
    selection: { type:null, id:null },
    simSpeed: 1,
    simDay: 0,
    accumulator: 0,
    countryNames: {},
    mapObject: null,
    mapSvg: null,
    mapDocument: null,
    panZoom: null
  };

  store.reset = function(){
    store.blocs = App.data.createBlocs();
    store.isoToBloc = {};
    store.people = [];
    store.businesses = [];
    store.newsItems = [];
    store.econHist = {};
    store.tickerData = {};
    store.selectedBlocId = "NA";
    store.selection = { type:null, id:null };
    store.simSpeed = 1;
    store.simDay = 0;
    store.accumulator = 0;
    store.countryNames = {};
    store.mapObject = null;
    store.mapSvg = null;
    store.mapDocument = null;
    store.panZoom = null;

    store.blocs.forEach(function(bloc){
      store.econHist[bloc.id] = [];
      bloc.members.forEach(function(iso){
        store.isoToBloc[iso] = bloc.id;
      });
    });
  };

  store.updateMapRefs = function(objectEl, svgEl, docEl, panZoom){
    store.mapObject = objectEl;
    store.mapSvg = svgEl;
    store.mapDocument = docEl;
    store.panZoom = panZoom || null;
  };

  store.getBloc = function(id){
    return store.blocs.find(function(bloc){ return bloc.id === id; }) || null;
  };

  store.getBlocByCountry = function(iso){
    return store.getBloc(store.isoToBloc[iso] || "NA");
  };

  store.getPerson = function(id){
    return store.people.find(function(person){ return person.id === id; }) || null;
  };

  store.getBusiness = function(id){
    return store.businesses.find(function(business){ return business.id === id; }) || null;
  };

  store.setCountryName = function(iso, name){
    if (iso && name) {
      store.countryNames[iso] = name;
    }
  };

  store.getCountryName = function(iso){
    return store.countryNames[iso] || iso;
  };

  store.selectPerson = function(id){
    var person = store.getPerson(id);
    if (!person) return;
    store.selection = { type:"person", id:id };
    store.selectedBlocId = person.blocId;
  };

  store.selectCountry = function(iso){
    var bloc = store.getBlocByCountry(iso);
    store.selection = { type:"country", id:iso };
    if (bloc) {
      store.selectedBlocId = bloc.id;
    }
  };

  store.clearSelection = function(){
    store.selection = { type:null, id:null };
  };

  store.setSelectedBloc = function(id){
    store.selectedBlocId = id;
  };

  store.setSimSpeed = function(speed){
    store.simSpeed = speed;
  };

  store.getCountryPeople = function(iso){
    return store.people.filter(function(person){
      return person.countryISO === iso;
    });
  };

  store.getCountryBusinesses = function(iso){
    return store.businesses.filter(function(business){
      return business.countryISO === iso;
    });
  };

  store.getCountryRichestPerson = function(iso){
    return store.getCountryPeople(iso).slice().sort(function(a, b){
      return b.netWorthGU - a.netWorthGU;
    })[0] || null;
  };

  store.getCountryTopBusiness = function(iso){
    return store.getCountryBusinesses(iso).slice().sort(function(a, b){
      return b.valuationGU - a.valuationGU;
    })[0] || null;
  };

  store.getUSStateActivity = function(){
    return App.data.US_STATE_CODES.map(function(code){
      var people = store.people.filter(function(person){
        return person.countryISO === "US" && person.state === code;
      });
      var businesses = store.businesses.filter(function(business){
        var owner = store.getPerson(business.ownerId);
        return owner && owner.countryISO === "US" && owner.state === code;
      });
      return {
        code: code,
        name: App.data.US_STATE_NAMES[code] || code,
        people: people.length,
        businesses: businesses.length
      };
    }).sort(function(a, b){
      if (b.people !== a.people) return b.people - a.people;
      return a.name.localeCompare(b.name);
    });
  };

  App.store = store;
})(window);
