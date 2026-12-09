document.getElementById('app').innerHTML = `
<div>
  <label class="section">Image Style</label>
  <div class="radio-grid">
    <label><input type="radio" name="style" value="Anime character design, high quality, detailed, clean lineart" checked> Clean Anime</label>
    <label><input type="radio" name="style" value="Semi-realistic anime style, highly detailed"> Semi-Realistic</label>
    <label><input type="radio" name="style" value="Cel-shaded anime style, bold lines, vibrant colors"> Cel-Shaded</label>
  </div>
</div>
<div>
  <label class="section">Gender</label>
  <div class="radio-grid">
    <label><input type="radio" name="gender" value="male" checked> Male</label>
    <label><input type="radio" name="gender" value="female"> Female</label>
  </div>
</div>
<div>
  <label class="section">Age</label>
  <div class="radio-grid">
    <label><input type="radio" name="age" value="child"> Child</label>
    <label><input type="radio" name="age" value="teen"> Teen</label>
    <label><input type="radio" name="age" value="young adult" checked> Young Adult</label>
    <label><input type="radio" name="age" value="adult"> Adult</label>
    <label><input type="radio" name="age" value="old"> Old</label>
  </div>
</div>
<div>
  <label class="section">Height</label>
  <input type="range" id="height" min="36" max="90" value="66">
  <div class="height-display" id="heightDisplay">5'6"</div>
</div>
<div>
  <label class="section">Body</label>
  <div class="radio-grid">
    <label><input type="radio" name="body" value="slim"> Slim</label>
    <label><input type="radio" name="body" value="athletic" checked> Athletic</label>
    <label><input type="radio" name="body" value="muscular"> Muscular</label>
  </div>
</div>
<div>
  <label class="section">Skin Tone + Color</label>
  <div class="radio-grid">
    <label><input type="radio" name="skin" value="fair"> Fair</label>
    <label><input type="radio" name="skin" value="medium" checked> Medium</label>
    <label><input type="radio" name="skin" value="dark"> Dark</label>
  </div>
  <input type="color" id="skinPicker" value="#c68642">
</div>
<div>
  <label class="section">Hair Color + Color Picker</label>
  <div class="radio-grid">
    <label><input type="radio" name="hairColor" value="black" checked> Black</label>
    <label><input type="radio" name="hairColor" value="brown"> Brown</label>
    <label><input type="radio" name="hairColor" value="blonde"> Blonde</label>
  </div>
  <input type="color" id="hairPicker" value="#000000">
</div>
<div>
  <label class="section">View</label>
  <div class="radio-grid">
    <label><input type="radio" name="view" value="three-quarter angle" checked> Three-Quarter</label>
    <label><input type="radio" name="view" value="front view"> Front</label>
    <label><input type="radio" name="view" value="side view"> Side</label>
    <label><input type="radio" name="view" value="back view"> Back</label>
  </div>
</div>
`;

const heightEl = document.getElementById('height');
const heightDisplay = document.getElementById('heightDisplay');
const promptEl = document.getElementById('prompt');
const skinPicker = document.getElementById('skinPicker');
const hairPicker = document.getElementById('hairPicker');

function getRadio(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : '';
}

function formatHeight(inches) {
  const feet = Math.floor(inches / 12);
  const ins = inches % 12;
  return ins === 0 ? `${feet} feet tall` : `${feet} feet ${ins} inches tall`;
}

function updateHeight() {
  const inches = parseInt(heightEl.value);
  const feet = Math.floor(inches / 12);
  const ins = inches % 12;
  heightDisplay.textContent = ins === 0 ? `${feet}'0"` : `${feet}'${ins}"`;
}

function generatePrompt() {
  const style = getRadio('style');
  const gender = getRadio('gender');
  const age = getRadio('age');
  const height = formatHeight(parseInt(heightEl.value));
  const body = getRadio('body');
  const skin = getRadio('skin');
  const skinHex = skinPicker.value;
  const hair = getRadio('hairColor');
  const hairHex = hairPicker.value;
  const view = getRadio('view');

  const prompt = `${style}, soft studio lighting, full body view from head to toe, ${view}, standing pose, plain white background, ${age} ${gender} fantasy adventurer, height ${height}, ${body} body build, ${skin} skin tone (exact color ${skinHex}), ${hair} hair (exact color ${hairHex}), clear view of face and proportions, character concept art, sharp focus, 8k`;
  promptEl.value = prompt;
}

heightEl.addEventListener('input', () => { updateHeight(); generatePrompt(); });
document.querySelectorAll('input[type="radio"], input[type="color"]').forEach(el => el.addEventListener('change', generatePrompt));
document.getElementById('copyBtn').addEventListener('click', () => navigator.clipboard.writeText(promptEl.value));
document.getElementById('resetBtn').addEventListener('click', () => { location.reload(); });

updateHeight();
generatePrompt();
