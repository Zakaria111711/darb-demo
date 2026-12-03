// tokens.html only: prints the computed px of each type step and the viewport width.
(function () {
  function run() {
    document.querySelectorAll('#scale .sc').forEach(function (row) {
      var ar = row.querySelector('.sc-ar'), en = row.querySelector('.sc-en');
      var a = Math.round(parseFloat(getComputedStyle(ar).fontSize)), b = Math.round(parseFloat(getComputedStyle(en).fontSize));
      row.querySelector('i').textContent = a + 'px';
      if (a !== b) row.querySelector('i').textContent = 'AR ' + a + ' / EN ' + b + 'px';
    });
    document.getElementById('vw').textContent = '(' + window.innerWidth + 'px viewport)';
  }
  run(); window.addEventListener('resize', run);
})();
