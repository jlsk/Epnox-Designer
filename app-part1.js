document.getElementById('app').innerHTML = `<div>
      <label class="section">Image Style</label>
      <div class="radio-grid">
        <label><input type="radio" name="style" value="Anime character design, high quality, detailed, clean lineart" checked> Clean Anime</label>
        <label><input type="radio" name="style" value="High quality anime concept art, detailed, vibrant colors, clean lineart"> Concept Art Anime</label>
        <label><input type="radio" name="style" value="Semi-realistic anime style, highly detailed, soft lighting, realistic proportions"> Semi-Realistic Anime</label>
        <label><input type="radio" name="style" value="Soft painterly anime style, detailed, gentle lighting, artistic"> Painterly Anime</label>
        <label><input type="radio" name="style" value="Cel-shaded anime style, bold lines, vibrant colors, game character"> Cel-Shaded Anime</label>
        <label><input type="radio" name="style" value="Modern anime key visual style, highly detailed, cinematic lighting"> Key Visual Anime</label>
        <label><input type="radio" name="style" value="Studio Ghibli inspired anime style, soft, detailed, warm lighting"> Ghibli-Inspired</label>
        <label><input type="radio" name="style" value="Detailed anime character sheet style, clean, consistent design"> Character Sheet Style</label>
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
      <label class="section">Apparent Age</label>
      <div class="radio-grid">
        <label><input type="radio" name="age" value="child"> Child</label>
        <label><input type="radio" name="age" value="teen"> Teen</label>
        <label><input type="radio" name="age" value="late teens"> Late Teens</label>
        <label><input type="radio" name="age" value="young adult" checked> Young Adult</label>
        <label><input type="radio" name="age" value="adult"> Adult</label>
        <label><input type="radio" name="age" value="mature adult"> Mature Adult</label>
        <label><input type="radio" name="age" value="old"> Old</label>
      </div>
    </div>

    <div>
      <label class="section">Height</label>
      <input type="range" id="height" min="36" max="90" value="66" step="1">
      <div class="height-display" id="heightDisplay">5'6"</div>
    </div>;