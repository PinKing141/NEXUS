(function(global){
  var App = global.Nexus || (global.Nexus = {});

  function boot(){
    App.store.reset();
    App.ui.initUI();

    App.map.init().then(function(){
      App.sim.initSim();
      App.ui.renderAll();
      App.sim.start();
    }).catch(function(error){
      console.error(error);
      document.getElementById("dc").innerHTML =
        "<div class='empty'><div class='big'>!</div><div>Map failed to load.<br>Check the console for details.</div></div>";
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})(window);
