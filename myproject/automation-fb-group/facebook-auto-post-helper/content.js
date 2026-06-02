/*
Facebook page helper.

Provides visual helper panel.
Does NOT submit posts automatically.
*/

(function () {

  const panel =
      document.createElement("div");

  panel.style.position = "fixed";
  panel.style.right = "20px";
  panel.style.bottom = "20px";
  panel.style.zIndex = "999999";

  panel.style.background = "#fff";
  panel.style.padding = "10px";

  panel.innerHTML = `
      <b>Automobile Publisher</b>
      <br>
      Use popup to copy content.
  `;

  document.body.appendChild(panel);

})();