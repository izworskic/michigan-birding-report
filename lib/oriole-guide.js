// Only use these specific, credited adult male reference photographs. A rotating
// species portrait can change age or sex, invalidating the field marks below.
'use strict';

function orioleGuide() {
  return `<div id="oriole-guide">
  <header class="field-intro">
    <div class="ori-index"><a href="/species">Michigan field guide &nbsp; / &nbsp; All birds</a><a href="#reports">Michigan reports ↓</a></div>
    <figure id="portrait"><button id="plate" disabled type="button" aria-label="Enlarge Baltimore Oriole photograph" data-zoom="balori"><img src="https://inaturalist-open-data.s3.amazonaws.com/photos/775013468/medium.jpg" width="375" height="500" alt="Adult male Baltimore Oriole on an upright branch, with a black head and brilliant orange breast."><span class="zoom"><span aria-hidden="true">＋</span><span class="enlarge"> Enlarge</span></span></button>
       <figcaption>Adult male · <a href="#ori-sources">Photo by Daniel Z · CC BY</a></figcaption>
    </figure>
    <div class="ori-title">
      <span>Blackbirds &amp; orioles</span>
      <h1>Baltimore Oriole</h1><p class="species-sci">Icterus galbula</p>
    </div>
    <div class="ori-switch" role="group" aria-label="Explore Baltimore Orioles" hidden>
      <button id="spring" aria-pressed="true">Spring return</button>
      <button id="fall" aria-pressed="false">Departure</button>
      <button id="compare" aria-pressed="false">Compare birds</button>
    </div>
    <div class="ori-content">
      <div id="ori-timing">
        <div aria-live="polite">
          <section id="arrival">
            <h2><span class="sr-season">When do orioles return to Michigan? </span>Late April through May</h2>
            <p id="fieldAnswer">Start watching flowering trees in late April. Put out a fresh orange half and listen for a whistle high in the branches.</p>
          </section>
          <section id="departure">
            <h2><span class="sr-season">When do orioles leave Michigan? </span>July through August</h2>
            <p>Many Baltimore Orioles head south before summer ends. Some linger into September. A quiet feeder alone can’t tell you when the last bird left.</p>
          </section>
        </div>
        <section id="ori-book" hidden>
          <div class="ori-caption"><h2>Past seasons</h2><select id="ori-county" aria-label="Choose a Michigan county"></select></div>
          <div class="ori-dates" role="group" aria-label="Historical sample date"><button id="early">April 15</button><button id="late">May 15</button></div>
          <div id="ori-history" role="status" aria-atomic="true"></div>
          <button id="ori-retry" hidden>Try again</button>
        </section>
        <div class="ori-go">
          <a class="field-primary" href="/predictions?bird=balori&amp;target=Baltimore%20Oriole">Plan a birding trip ↗</a>
          <a id="ori-there" hidden>County report</a>
        </div>
      </div>
      <section class="matchbox" id="matchbox" hidden><h2>Look below the black hood</h2><p class="lead">Both adult males have one. Check the breast in good light.</p>
<div class="pair"><div><button aria-label="Enlarge adult male Baltimore Oriole" data-zoom="balori"><img src="https://inaturalist-open-data.s3.amazonaws.com/photos/775013468/medium.jpg" alt="Baltimore Oriole with flame-orange breast below a black hood."><span class="zoom">＋</span></button><h3>Baltimore Oriole</h3><p>Bright orange below, with a broad white bar on the black wing.</p></div>
<div><button aria-label="Enlarge adult male Orchard Oriole" data-zoom="orcori"><img loading="lazy" src="https://inaturalist-open-data.s3.amazonaws.com/photos/382798029/medium.jpeg" alt="Orchard Oriole with deep chestnut underparts and a black hood."><span class="zoom">＋</span></button><h3>Orchard Oriole</h3><p>Rich chestnut below. The smaller body can be hard to judge alone.</p></div></div>
<div class="quiz"><b>What color was the breast?</b>
<div class="quizbtn"><button aria-pressed="false" data-color="0">Bright orange</button><button aria-pressed="false" data-color="1">Chestnut</button><button aria-pressed="false" data-color="3">Yellow</button><button aria-pressed="false" data-color="2">Unsure</button></div>
<p id="feedback" aria-live="polite">Females and young birds can be yellowish. This pair shows adult males only.</p>
<button id="again">Back to spring reports</button></div></section>
    </div>
  </header>
  <details id="ori-sources">
    <summary>How to read these dates &amp; photo credits</summary>
    <p>These are typical <a href="https://whentobird.com/birds/baltimore-oriole/michigan/">Michigan seasons</a>. See <a href="https://journeynorth.org/resources/baltimore-oriole-annual-cycle">Journey North</a> for the annual cycle and <a href="https://www.audubon.org/field-guide/bird/baltimore-oriole">Audubon</a> for fall migration. Each historical sample checks eBird reports for one day in that county. Reporting effort varies. These dates cannot establish first arrival, last departure or your chances of seeing a bird.</p>
    <p>Reference photographs show adult males. Baltimore Oriole © <a href="https://www.inaturalist.org/observations/420440632">Daniel Z</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a>). Orchard Oriole via <a href="https://www.inaturalist.org/photos/382798029">Chrissy McClarren and Andy Reago</a> (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>). Both via iNaturalist, cropped in some views. <a href="https://www.allaboutbirds.org/guide/Baltimore_Oriole/species-compare/">More plumages at Cornell ↗</a></p>
  </details>
  <dialog id="ori-photo" aria-labelledby="ori-species"><div class="ori-caption"><h2 id="ori-species"></h2><button id="ori-close">Close ×</button></div><img id="ori-large" alt=""><p id="ori-credit"></p></dialog>
</div>`;
}

module.exports = { orioleGuide };
