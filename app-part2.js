const heightEl = document.getElementById('height');
const heightDisplay = document.getElementById('heightDisplay');
const customEl = document.getElementById('custom');
const skinPicker = document.getElementById('skinPicker');
const hairPicker = document.getElementById('hairPicker');
const promptEl = document.getElementById('prompt');
const copyBtn = document.getElementById('copyBtn');
const resetBtn = document.getElementById('resetBtn');

function getRadio(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : '';
}

function formatHeight(totalInches) {
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  const display = inches === 0 ? `${feet}'0"` : `${feet}'${inches}"`;
  const text = inches === 0 ? `${feet} feet tall` : `${feet} feet ${inches} inches tall`;
  return { display, text };
}

function updateHeightDisplay() {
  const { display } = formatHeight(parseInt(heightEl.value));
  heightDisplay.textContent = display;
}

function generatePrompt() {
  const style = getRadio('style');
  const gender = getRadio('gender');
  const age = getRadio('age');
  const { text: height } = formatHeight(parseInt(heightEl.value));
  const body = getRadio('body');
  const skin = getRadio('skin');
  const skinHex = skinPicker.value;
  const eyes = getRadio('eyes');
  const expression = getRadio('expression');
  const hairColor = getRadio('hairColor');
  const hairHex = hairPicker.value;
  const hairLength = getRadio('hairLength');
  const hairType = getRadio('hairType');
  const clothing = getRadio('clothing');
  const pose = getRadio('pose');
  const view = getRadio('view');
  const custom = customEl.value.trim();

  const details = [];
  if (document.getElementById('freckles').checked) details.push('light freckles');
  if (document.getElementById('scar').checked) details.push('small scar on face');
  if (document.getElementById('glasses').checked) details.push('wearing glasses');
  if (document.getElementById('earrings').checked) details.push('earrings');
  if (document.getElementById('tattoo').checked) details.push('small visible tattoo');

  const hairDesc = `${hairLength} ${hairType} ${hairColor} hair (exact color ${hairHex})`;
  const detailsText = details.length ? ', ' + details.join(', ') : '';
  const customText = custom ? ', ' + custom : '';

  const prompt = `${style}, soft studio lighting, full body view from head to toe, ${view}, ${pose}, plain white background, ${age} ${gender} fantasy adventurer, height ${height}, ${body} body build, ${skin} skin tone (exact color ${skinHex}), ${eyes} eyes, ${expression} facial expression, ${hairDesc}${detailsText}${customText}, wearing ${clothing}, clear view of face, eyes, skin tone, body proportions and build, character concept art, sharp focus, 8k`;

  promptEl.value = prompt;
}