/*
 * Flood Tuber Package Builder — application logic (no framework, no build step).
 *
 * File layout (top to bottom):
 *   1. translations      UI strings per language (en, fr, tr, ja, zh) + tutorial HTML
 *   2. language          setLanguage(), language detection and choice
 *   3. state             slots, files, images, dirty flag
 *   4. slots & preview   drop zones, loadFile(), updatePreview(), preview modes
 *   5. settings.ini      generateSettingsIni() and the ZIP export button
 *                        importZip(): the reverse, reopens a ZIP
 *   6. simulation       "Simulation" mode: a small state machine that mimics the
 *                        Flood Tuber OBS plugin (talking / idle / action / blink)
 *   7. magic wand        image editor: background removal (flood fill, erasers) and the
 *                        difference eraser (copies the model's pixels), move and scale,
 *                        restore brush, undo/redo, zoom
 *   8. tutorials         tutorial dialog
 *
 * Data model: each sprite slot is identified by its base name, without extension
 * (e.g. "idle"). The extension written into the ZIP follows the real format of the file.
 *   files[name]   -> the File written into the ZIP (the user's file, or a PNG after
 *                    conversion or the magic wand)
 *   formats[name] -> { kind, ext, animated, frames, w, h }, read from the file signature
 *   images[name]  -> { img, url }: the loaded <img> and its object URL
 *   slots[name]   -> DOM references for the slot card
 *
 * The base names (SLOT_ORDER), the extensions and the settings.ini keys are a contract
 * with Flood Tuber. Change them only together.
 *
 * Target version (#targetVersion): the package is built for Flood Tuber 1.3.0 (talk
 * images A to C, fewer settings) or 1.4.0 (everything). Images keep their format in both. Elements that only exist
 * in 1.4.0 carry data-since="1.4.0" in index.html; is13() is the test used in this file.
 *
 * To add a language: copy the `en` block below, translate every key, then add a
 * matching <option value="xx"> in #langSelect (index.html).
 */
const translations = {
  en: {
    title: "Flood Tuber Package Builder",
    wandBtn: "Edit: background, erasers, position",
    wandTitle: "Edit image",
    wandDone: "Image updated.",
    exportReady: "Images: {n} of {total}. Ready to export.",
    importZip: "Open a ZIP",
    importTip: "Resume an avatar: images and settings.ini",
    importConfirm: "Replace the current avatar with {file}? The loaded images and the settings will be lost.",
    importReplace: "Replace",
    importReading: "Reading the ZIP...",
    importBad: "{file}: this ZIP cannot be read.",
    importTooBig: "{file}: this ZIP is too large to be opened here.",
    importNoIdle: "{file}: no avatar found. The ZIP must hold an idle image.",
    importDone: "{name} opened. Images: {n}.",
    importSkipped: "Not readable, left out: {files}.",
    importSeveral: "The ZIP holds {count} avatars: only this one is opened.",
    importNoIni: "No settings.ini: default settings.",
    toolMove: "Move",
    toolRecover: "Restore brush",
    hintEraser: "Brush over what must become transparent.",
    hintMagic: "Brush over a colour: only that colour, from where you start, becomes transparent.",
    hintDiff: "Brush over the tinted areas to give them back the model's pixels.",
    hintMove: "Drag the image to line it up with the model shown behind it. Arrow keys: 1 px, with Shift: 10 px.",
    hintRecover: "Brush over what was removed by mistake: the original pixels come back.",
    moveX: "Horizontal (px):",
    moveY: "Vertical (px):",
    moveReset: "Reset position",
    slotsTitle: "Images",
    slotsHint: "Only idle is required. Drop a file anywhere in a slot.",
    eyesOpen: "Eyes open",
    eyesClosed: "Eyes closed",
    slotIdle: "Idle",
    slotTalk: "Talk",
    slotAction: "Action",
    startHere: "Start here",
    slotAdd: "Add {file}",
    slotCompare: "Compare {file} with idle",
    previewTitle: "Preview",
    viewModes: "Preview mode",
    modeLayers: "Layers",
    modeDiff: "Differences",
    modeSim: "Simulation",
    viewOptions: "Preview options",
    stateOver: "{file} over idle",
    stateDiff: "{file} compared with idle: {pct} %",
    zoomIn: "Zoom in (+)",
    zoomOut: "Zoom out (−)",
    zoomFitTip: "Fit to preview (0)",
    bgColor: "Background colour",
    stackEmpty: "Add idle: your avatar shows here and stays visible while you work.",
    settingsTitle: "Settings",
    settingsHint: "Saved in settings.ini. The default values are fine to start with.",
    groupVoice: "Voice",
    groupBlink: "Blink",
    groupAction: "Action",
    groupMotion: "Motion",
    generateZip: "Download ZIP",
    exportMissing: "Add idle to be able to export.",
    langLabel: "Language",
    globalOpacity: "Opacity:",
    avatarName: "Avatar name (folder):",
    authorName: "Author:",
    clickOrDrop: "Click or drop",
    idleRequired: "idle is required!",
    simIdle: "IDLE",
    simTalking: "TALKING",
    simAction: "ACTION",
    simBlink: "blink",
    removeBtn: "Remove this sprite",
    removeDone: "Sprite removed.",
    wandHint: "Click on the background to make it transparent. Adjust the tolerance if needed.",
    wandTolerance: "Tolerance:",
    wandGlobal: "All areas of this colour",
    wandInfo: "{n} px removed",
    wandApply: "Apply",
    wandCancel: "Cancel",
    wandRestore: "Restore original",
    wandRestored: "Original restored.",
    toolWand: "Wand",
    toolEraser: "Eraser",
    toolMagic: "Magic eraser",
    wandSize: "Size:",
    wandGrow: "Expand background:",
    wandUndo: "Undo",
    zoomFit: "Fit",
    bgLabel: "Background:",
    bgImage: "Image",
    bgReset: "Reset",
    wandRedo: "Redo",
    wandKeys: "Click adds. Click again or right-click removes. Shift+click stacks. Delete removes the last. Wand clears all.",
    wandZones: "{n} zones selected",
    tutorials: "Tutorials",
    close: "Close",
    tutoBody: `
<h3>What is this builder for?</h3>
<p>The Flood Tuber Package Builder prepares an avatar package for the Flood Tuber OBS plugin. It places your expression images under the correct file names, generates the <code>settings.ini</code> file and creates a ZIP ready to use. Everything runs in your browser: no image is sent to a server.</p>
<h3>Character generators</h3>
<p>charat.me and picrew.me are online avatar generators: you build a character from parts (face, eyes, mouth, clothes…). They help you get the expressions that match the builder's slots (open mouth, closed eyes, pose…).</p>
<p class="tuto-links"><a href="https://charat.me/" target="_blank" rel="noreferrer">charat.me</a><a href="https://picrew.me/" target="_blank" rel="noreferrer">picrew.me</a></p>
<h3>Steps</h3>
<ol>
<li>Create your images with a generator, or use your own drawings.</li>
<li>Drop each expression into its slot. <code>idle</code> is required; <code>talk_a/b/c</code> are the mouth images while speaking, and the <code>_blink</code> variants handle blinking while speaking.</li>
<li>Click a slot to compare its image with idle in the preview (Layers and Differences modes).</li>
<li>If the background gets in the way, use the magic wand, the eraser or the magic eraser.</li>
<li>Test the behaviour with the Simulation mode.</li>
<li>Adjust the <code>settings.ini</code> values, then download the ZIP.</li>
<li>Unzip the file and place the avatar folder where the Flood Tuber plugin looks for it (see the plugin README).</li>
<li>To resume an avatar later, open its ZIP with "Open a ZIP".</li>
</ol>`,
    generating: "Generating ZIP...",
    success: "ZIP downloaded!",
    extraTalk: "Extra talk images (D, E, F)",
    talkGap: "{missing} missing before {last}: during speech, each missing step shows the previous image.",
    animTotalOver: "{file}: {frames} frames of {w}×{h} px take about {size} of video memory. Flood Tuber cuts the animation beyond 1 GB.",
    animTotalNear: "{file}: {frames} frames of {w}×{h} px take about {size} of video memory, close to the 1 GB limit where Flood Tuber cuts the animation.",
    apngFrameOver: "{file}: one decoded frame takes {size}. Flood Tuber refuses an APNG whose frame exceeds 256 MB.",
    apngFrameNear: "{file}: one decoded frame takes {size}, close to the 256 MB limit above which Flood Tuber refuses an APNG.",
    nameInvalid: "Enter an avatar name. Characters \\ / : * ? \" < > | and leading or trailing spaces and dots are removed.",
    intervalError: "{section}: the minimum must not exceed the maximum.",
    notImage: "{file}: this file is not a readable image.",
    convertedPng: "{file}: converted to PNG.",
    mouth_mode: "Mouth Mode",
    mouth_range: "Volume Range (dB)",
    targetVersion: "Flood Tuber version:",
    v13Named: "{files}: kept as they are. Flood Tuber 1.3.0 only finds .png names by itself: choose these files by hand in the source properties.",
    v13Idle: "idle: Flood Tuber 1.3.0 does not find an avatar folder without idle.png. Use a PNG image for idle.",
    v13Skipped: "{files}: not exported. Flood Tuber 1.3.0 only uses talk images A to C.",
    animNoEdit: "GIF or animated image: editing is not available here. Use a third-party tool such as ezgif.com.",
    toolDiff: "Difference eraser",
    wandRef: "Model:",
    diffLeft: "{n} px differ from {ref}",
    // Settings labels from official locale
    threshold: "Activation Threshold (dB)",
    release_delay: "Release Delay (ms)",
    talking_speed: "Mouth Speed (sec/frame)",
    blink_duration: "Blink Duration (ms)",
    blink_interval_min: "Min Interval (ms)",
    blink_interval_max: "Max Interval (ms)",
    action_duration: "Action Duration (ms)",
    action_interval_min: "Min Wait (ms)",
    action_interval_max: "Max Wait (ms)",
    motion_type: "Effect",
    motion_speed: "Speed (%)",
    motion_strength: "Strength",
    reference_height: "Reference Height (px)",
    mirror: "Mirror Horizontally"
  },
  fr: {
    title: "Flood Tuber Package Builder",
    wandBtn: "Retoucher : fond, gommes, position",
    wandTitle: "Retoucher l’image",
    wandDone: "Image mise à jour.",
    exportReady: "Images : {n} sur {total}. Prêt à exporter.",
    importZip: "Ouvrir un ZIP",
    importTip: "Reprendre un avatar : images et settings.ini",
    importConfirm: "Remplacer l’avatar en cours par {file} ? Les images chargées et les réglages seront perdus.",
    importReplace: "Remplacer",
    importReading: "Lecture du ZIP...",
    importBad: "{file} : ce ZIP est illisible.",
    importTooBig: "{file} : ce ZIP est trop gros pour être ouvert ici.",
    importNoIdle: "{file} : aucun avatar trouvé. Le ZIP doit contenir une image idle.",
    importDone: "{name} ouvert. Images : {n}.",
    importSkipped: "Illisibles, laissées de côté : {files}.",
    importSeveral: "Le ZIP contient {count} avatars : seul celui-ci est ouvert.",
    importNoIni: "Pas de settings.ini : réglages par défaut.",
    toolMove: "Déplacer",
    toolRecover: "Pinceau de restauration",
    hintEraser: "Passez sur ce qui doit devenir transparent.",
    hintMagic: "Passez sur une couleur : seule la couleur du point de départ devient transparente.",
    hintDiff: "Passez sur les zones teintées pour leur rendre les pixels du modèle.",
    hintMove: "Faites glisser l’image pour l’aligner sur le modèle affiché derrière. Flèches : 1 px, avec Maj : 10 px.",
    hintRecover: "Passez sur ce qui a été effacé par erreur : les pixels d’origine reviennent.",
    moveX: "Horizontal (px) :",
    moveY: "Vertical (px) :",
    moveReset: "Réinitialiser la position",
    slotsTitle: "Images",
    slotsHint: "Seule idle est obligatoire. Déposez un fichier n’importe où dans une case.",
    eyesOpen: "Yeux ouverts",
    eyesClosed: "Yeux fermés",
    slotIdle: "Repos",
    slotTalk: "Parole",
    slotAction: "Action",
    startHere: "Commencez ici",
    slotAdd: "Ajouter {file}",
    slotCompare: "Comparer {file} à idle",
    previewTitle: "Aperçu",
    viewModes: "Mode d’aperçu",
    modeLayers: "Calques",
    modeDiff: "Différences",
    modeSim: "Simulation",
    viewOptions: "Options d’aperçu",
    stateOver: "{file} sur idle",
    stateDiff: "{file} comparée à idle : {pct} %",
    zoomIn: "Zoomer (+)",
    zoomOut: "Dézoomer (−)",
    zoomFitTip: "Ajuster à l’aperçu (0)",
    bgColor: "Couleur de fond",
    stackEmpty: "Ajoutez idle : votre avatar s’affiche ici et reste visible pendant que vous travaillez.",
    settingsTitle: "Réglages",
    settingsHint: "Enregistrés dans settings.ini. Les valeurs par défaut conviennent pour commencer.",
    groupVoice: "Voix",
    groupBlink: "Clignement",
    groupAction: "Action",
    groupMotion: "Mouvement",
    generateZip: "Télécharger le ZIP",
    exportMissing: "Ajoutez idle pour pouvoir exporter.",
    langLabel: "Langue",
    globalOpacity: "Opacité :",
    avatarName: "Nom de l’avatar (dossier) :",
    authorName: "Auteur :",
    clickOrDrop: "Cliquez ou déposez",
    idleRequired: "idle est obligatoire !",
    simIdle: "REPOS",
    simTalking: "PARLE",
    simAction: "ACTION",
    simBlink: "clignement",
    removeBtn: "Retirer ce sprite",
    removeDone: "Sprite retiré.",
    wandHint: "Cliquez sur le fond pour le rendre transparent. Ajustez la tolérance si besoin.",
    wandTolerance: "Tolérance :",
    wandGlobal: "Toutes les zones de cette couleur",
    wandInfo: "{n} px effacés",
    wandApply: "Appliquer",
    wandCancel: "Annuler",
    wandRestore: "Restaurer l’original",
    wandRestored: "Original restauré.",
    toolWand: "Baguette",
    toolEraser: "Gomme",
    toolMagic: "Gomme magique",
    wandSize: "Taille :",
    wandGrow: "Élargir le fond :",
    wandUndo: "Défaire",
    zoomFit: "Ajuster",
    bgLabel: "Fond :",
    bgImage: "Image",
    bgReset: "Réinitialiser",
    wandRedo: "Rétablir",
    wandKeys: "Clic ajoute. Reclic ou clic droit retire. Maj+clic superpose. Suppr retire la dernière. Baguette efface tout.",
    wandZones: "{n} zones sélectionnées",
    tutorials: "Tutoriels",
    close: "Fermer",
    tutoBody: `
<h3>À quoi sert ce builder ?</h3>
<p>Le Flood Tuber Package Builder prépare un package d’avatar pour le plugin OBS Flood Tuber. Il range tes images d’expressions sous les bons noms de fichiers, génère le fichier <code>settings.ini</code> et crée un ZIP prêt à utiliser. Tout se fait dans ton navigateur : aucune image n’est envoyée sur un serveur.</p>
<h3>Les générateurs de personnages</h3>
<p>charat.me et picrew.me sont des générateurs d’avatars en ligne : tu composes un personnage à partir de parties (visage, yeux, bouche, vêtements…). Ils permettent d’obtenir les expressions qui correspondent aux emplacements du builder (bouche ouverte, yeux fermés, pose…).</p>
<p class="tuto-links"><a href="https://charat.me/" target="_blank" rel="noreferrer">charat.me</a><a href="https://picrew.me/" target="_blank" rel="noreferrer">picrew.me</a></p>
<h3>Étapes</h3>
<ol>
<li>Crée tes images avec un générateur, ou utilise tes propres dessins.</li>
<li>Dépose chaque expression dans son emplacement. <code>idle</code> est obligatoire ; <code>talk_a/b/c</code> sont les images de bouche pendant la parole, et les variantes <code>_blink</code> gèrent le clignement en parlant.</li>
<li>Clique sur une case pour comparer son image à idle dans l’aperçu (modes Calques et Différences).</li>
<li>Si le fond gêne, utilise la baguette magique, la gomme ou la gomme magique.</li>
<li>Teste le comportement avec le mode Simulation.</li>
<li>Règle les valeurs de <code>settings.ini</code>, puis télécharge le ZIP.</li>
<li>Décompresse le ZIP et place le dossier de l’avatar là où le plugin Flood Tuber le cherche (voir le README du plugin).</li>
<li>Pour reprendre un avatar plus tard, ouvre son ZIP avec « Ouvrir un ZIP ».</li>
</ol>`,
    generating: "Génération du ZIP...",
    success: "ZIP téléchargé !",
    extraTalk: "Images de parole supplémentaires (D, E, F)",
    talkGap: "{missing} manquant avant {last} : pendant la parole, chaque étape manquante affiche l’image précédente.",
    animTotalOver: "{file} : {frames} images de {w}×{h} px occupent environ {size} de mémoire vidéo. Flood Tuber tronque l’animation au-delà de 1 Go.",
    animTotalNear: "{file} : {frames} images de {w}×{h} px occupent environ {size} de mémoire vidéo, proche de la limite de 1 Go au-delà de laquelle Flood Tuber tronque l’animation.",
    apngFrameOver: "{file} : une image décodée occupe {size}. Flood Tuber refuse un APNG dont une image dépasse 256 Mo.",
    apngFrameNear: "{file} : une image décodée occupe {size}, proche de la limite de 256 Mo au-delà de laquelle Flood Tuber refuse un APNG.",
    nameInvalid: "Saisissez un nom d’avatar. Les caractères \\ / : * ? \" < > | ainsi que les espaces et points en début et en fin sont retirés.",
    intervalError: "{section} : le minimum ne doit pas dépasser le maximum.",
    notImage: "{file} : ce fichier n’est pas une image lisible.",
    convertedPng: "{file} : converti en PNG.",
    mouth_mode: "Mode de la bouche",
    mouth_range: "Plage de volume (dB)",
    targetVersion: "Version de Flood Tuber :",
    v13Named: "{files} : gardés tels quels. Flood Tuber 1.3.0 ne trouve seul que les noms en .png : choisissez ces fichiers à la main dans les propriétés de la source.",
    v13Idle: "idle : Flood Tuber 1.3.0 ne trouve pas un dossier d’avatar sans idle.png. Utilisez une image PNG pour idle.",
    v13Skipped: "{files} : non exporté. Flood Tuber 1.3.0 n’utilise que les images de parole A à C.",
    animNoEdit: "GIF ou image animée : la retouche n’est pas disponible ici. Utilisez un outil tiers comme ezgif.com.",
    toolDiff: "Gomme de différences",
    wandRef: "Modèle :",
    diffLeft: "{n} px diffèrent de {ref}",
    threshold: "Seuil d'activation (dB)",
    release_delay: "Délai de relâchement (ms)",
    talking_speed: "Vitesse de la bouche (s/image)",
    blink_duration: "Durée du clignement (ms)",
    blink_interval_min: "Intervalle mini (ms)",
    blink_interval_max: "Intervalle maxi (ms)",
    action_duration: "Durée de l'action (ms)",
    action_interval_min: "Attente mini (ms)",
    action_interval_max: "Attente maxi (ms)",
    motion_type: "Effet",
    motion_speed: "Vitesse (%)",
    motion_strength: "Force",
    reference_height: "Hauteur de référence (px)",
    mirror: "Miroir horizontal"
  },
  ja: {
    title: "Flood Tuber パッケージビルダー",
    wandBtn: "編集：背景、消しゴム、位置",
    wandTitle: "画像を編集",
    wandDone: "画像を更新しました。",
    exportReady: "画像：{total} 枚中 {n} 枚。書き出しできます。",
    importZip: "ZIP を開く",
    importTip: "アバターの続きから：画像と settings.ini",
    importConfirm: "現在のアバターを {file} に置き換えますか？読み込んだ画像と設定は失われます。",
    importReplace: "置き換える",
    importReading: "ZIP を読み込み中...",
    importBad: "{file}：この ZIP は読み込めません。",
    importTooBig: "{file}：この ZIP は大きすぎるため、ここでは開けません。",
    importNoIdle: "{file}：アバターが見つかりません。ZIP には idle 画像が必要です。",
    importDone: "{name} を開きました。画像：{n} 枚。",
    importSkipped: "読み込めないため除外：{files}。",
    importSeveral: "ZIP には {count} 個のアバターがあります。開いたのはこの 1 個だけです。",
    importNoIni: "settings.ini がないため、初期設定を使用します。",
    toolMove: "移動",
    toolRecover: "復元ブラシ",
    hintEraser: "透明にしたい部分をなぞります。",
    hintMagic: "色の上をなぞると、開始点と同じ色だけが透明になります。",
    hintDiff: "色の付いた部分をなぞると、モデルのピクセルに戻ります。",
    hintMove: "画像をドラッグして、後ろに表示されたモデルに合わせます。矢印キー：1 px、Shift 併用：10 px。",
    hintRecover: "誤って消した部分をなぞると、元のピクセルが戻ります。",
    moveX: "横 (px):",
    moveY: "縦 (px):",
    moveReset: "位置をリセット",
    slotsTitle: "画像",
    slotsHint: "必須なのは idle だけです。ファイルはスロット内のどこにでもドロップできます。",
    eyesOpen: "目を開けた状態",
    eyesClosed: "目を閉じた状態",
    slotIdle: "待機",
    slotTalk: "会話",
    slotAction: "アクション",
    startHere: "ここから開始",
    slotAdd: "{file} を追加",
    slotCompare: "{file} を idle と比較",
    previewTitle: "プレビュー",
    viewModes: "プレビューモード",
    modeLayers: "レイヤー",
    modeDiff: "差分",
    modeSim: "シミュレーション",
    viewOptions: "プレビューの設定",
    stateOver: "idle の上に {file}",
    stateDiff: "{file} と idle の差分：{pct} %",
    zoomIn: "拡大 (+)",
    zoomOut: "縮小 (−)",
    zoomFitTip: "プレビューに合わせる (0)",
    bgColor: "背景色",
    stackEmpty: "idle を追加すると、アバターがここに表示され、作業中も見えたままになります。",
    settingsTitle: "設定",
    settingsHint: "settings.ini に保存されます。最初は初期値のままで問題ありません。",
    groupVoice: "音声",
    groupBlink: "まばたき",
    groupAction: "アクション",
    groupMotion: "動き",
    generateZip: "ZIP をダウンロード",
    exportMissing: "書き出すには idle を追加してください。",
    langLabel: "言語",
    globalOpacity: "不透明度:",
    avatarName: "アバター名（フォルダ）:",
    authorName: "作者:",
    clickOrDrop: "クリックまたはドロップ",
    idleRequired: "idle は必須です！",
    simIdle: "待機",
    simTalking: "会話中",
    simAction: "アクション",
    simBlink: "まばたき",
    removeBtn: "このスプライトを削除",
    removeDone: "スプライトを削除しました。",
    wandHint: "背景をクリックして透明にします。必要に応じて許容値を調整してください。",
    wandTolerance: "許容値:",
    wandGlobal: "この色のすべての領域",
    wandInfo: "{n} px を削除",
    wandApply: "適用",
    wandCancel: "キャンセル",
    wandRestore: "元に戻す",
    wandRestored: "元の画像を復元しました。",
    toolWand: "魔法の杖",
    toolEraser: "消しゴム",
    toolMagic: "マジック消しゴム",
    wandSize: "サイズ:",
    wandGrow: "背景を拡大:",
    wandUndo: "取り消し",
    zoomFit: "全体表示",
    bgLabel: "背景:",
    bgImage: "画像",
    bgReset: "リセット",
    wandRedo: "やり直し",
    wandKeys: "クリックで追加。再クリックか右クリックで解除。Shift+クリックで重ねる。Deleteで最後を解除。ワンドで全解除。",
    wandZones: "{n} 箇所を選択中",
    tutorials: "チュートリアル",
    close: "閉じる",
    tutoBody: `
<h3>このビルダーの用途</h3>
<p>Flood Tuber Package Builder は、OBS 用 Flood Tuber プラグインのアバターパッケージを作成します。表情画像を正しいファイル名で配置し、<code>settings.ini</code> を生成して、すぐ使える ZIP を作成します。すべてブラウザ内で処理され、画像がサーバーに送信されることはありません。</p>
<h3>キャラクタージェネレーター</h3>
<p>charat.me と picrew.me はオンラインのアバター作成ツールです。顔・目・口・服などのパーツからキャラクターを組み立てられます。ビルダーの各スロットに合う表情（口を開けた顔、目を閉じた顔、ポーズなど）を用意するのに役立ちます。</p>
<p class="tuto-links"><a href="https://charat.me/" target="_blank" rel="noreferrer">charat.me</a><a href="https://picrew.me/" target="_blank" rel="noreferrer">picrew.me</a></p>
<h3>手順</h3>
<ol>
<li>ジェネレーターで画像を作るか、自分の絵を使います。</li>
<li>各表情を対応するスロットにドロップします。<code>idle</code> は必須です。<code>talk_a/b/c</code> は話している間の口の画像で、<code>_blink</code> の版は話している間のまばたきに使われます。</li>
<li>スロットをクリックすると、プレビューで画像を idle と比較できます（レイヤーと差分モード）。</li>
<li>背景が邪魔なら、マジックワンド・消しゴム・マジック消しゴムを使います。</li>
<li>シミュレーションモードで動きを確認します。</li>
<li><code>settings.ini</code> の値を調整し、ZIP をダウンロードします。</li>
<li>ZIP を展開し、アバターのフォルダを Flood Tuber プラグインが探す場所に置きます（プラグインの README を参照）。</li>
<li>後でアバターの続きを編集するには、「ZIP を開く」でその ZIP を開きます。</li>
</ol>`,
    generating: "ZIPを生成中...",
    success: "ZIPをダウンロードしました！",
    extraTalk: "追加の会話画像（D、E、F）",
    talkGap: "{last} の前の {missing} がありません。会話中、欠けているステップでは直前の画像が表示されます。",
    animTotalOver: "{file}：{w}×{h} px のフレームが {frames} 枚で、ビデオメモリを約 {size} 使用します。Flood Tuber は 1 GB を超える分のアニメーションを切り捨てます。",
    animTotalNear: "{file}：{w}×{h} px のフレームが {frames} 枚で、ビデオメモリを約 {size} 使用します。Flood Tuber がアニメーションを切り捨てる 1 GB の上限に近い値です。",
    apngFrameOver: "{file}：デコード後の 1 フレームが {size} になります。Flood Tuber は 1 フレームが 256 MB を超える APNG を読み込みません。",
    apngFrameNear: "{file}：デコード後の 1 フレームが {size} になります。Flood Tuber が APNG を読み込まなくなる 256 MB の上限に近い値です。",
    nameInvalid: "アバター名を入力してください。\\ / : * ? \" < > | の文字と、先頭・末尾の空白およびピリオドは削除されます。",
    intervalError: "{section}：最小値が最大値を超えないようにしてください。",
    notImage: "{file}：このファイルは画像として読み込めません。",
    convertedPng: "{file}：PNG に変換しました。",
    mouth_mode: "口のモード",
    mouth_range: "音量の範囲 (dB)",
    targetVersion: "Flood Tuber のバージョン:",
    v13Named: "{files}：そのままの形式で書き出します。Flood Tuber 1.3.0 が自動で見つけるのは .png という名前だけです。これらのファイルはソースのプロパティで手動で選択してください。",
    v13Idle: "idle：Flood Tuber 1.3.0 は idle.png がないとアバターのフォルダーを見つけられません。idle には PNG 画像を使ってください。",
    v13Skipped: "{files}：書き出されません。Flood Tuber 1.3.0 が使う会話画像は A〜C のみです。",
    animNoEdit: "GIF またはアニメーション画像：ここでは編集できません。ezgif.com などの外部ツールを使ってください。",
    toolDiff: "差分消しゴム",
    wandRef: "モデル:",
    diffLeft: "{ref} と異なるピクセル：{n} px",
    threshold: "作動しきい値 (dB)",
    release_delay: "解放までの遅延 (ms)",
    talking_speed: "口の動作速度 (秒/フレーム)",
    blink_duration: "まばたきの長さ (ms)",
    blink_interval_min: "最小間隔 (ms)",
    blink_interval_max: "最大間隔 (ms)",
    action_duration: "アクションの長さ (ms)",
    action_interval_min: "最小待機 (ms)",
    action_interval_max: "最大待機 (ms)",
    motion_type: "エフェクト",
    motion_speed: "速度 (%)",
    motion_strength: "強さ",
    reference_height: "基準の高さ (px)",
    mirror: "左右反転"
  },
  zh: {
    title: "Flood Tuber 包构建器",
    wandBtn: "编辑：背景、橡皮擦、位置",
    wandTitle: "编辑图片",
    wandDone: "图片已更新。",
    exportReady: "图片：{n}/{total}。可以导出。",
    importZip: "打开 ZIP",
    importTip: "继续编辑头像：图片和 settings.ini",
    importConfirm: "用 {file} 替换当前头像？已加载的图片和设置将丢失。",
    importReplace: "替换",
    importReading: "正在读取 ZIP...",
    importBad: "{file}：无法读取此 ZIP。",
    importTooBig: "{file}：此 ZIP 太大，无法在此打开。",
    importNoIdle: "{file}：未找到头像。ZIP 中必须包含 idle 图片。",
    importDone: "已打开 {name}。图片：{n} 张。",
    importSkipped: "无法读取，已跳过：{files}。",
    importSeveral: "ZIP 中有 {count} 个头像：只打开了这一个。",
    importNoIni: "没有 settings.ini：使用默认设置。",
    toolMove: "移动",
    toolRecover: "恢复画笔",
    hintEraser: "涂抹需要变为透明的部分。",
    hintMagic: "涂抹某种颜色：只有与起点相同的颜色会变为透明。",
    hintDiff: "涂抹着色区域，恢复为参照图的像素。",
    hintMove: "拖动图片，使其与后面显示的参照图对齐。方向键：1 px，配合 Shift：10 px。",
    hintRecover: "涂抹误删的部分，即可恢复原始像素。",
    moveX: "水平 (px)：",
    moveY: "垂直 (px)：",
    moveReset: "重置位置",
    slotsTitle: "图片",
    slotsHint: "只有 idle 是必需的。可将文件拖放到插槽内的任意位置。",
    eyesOpen: "睁眼",
    eyesClosed: "闭眼",
    slotIdle: "待机",
    slotTalk: "说话",
    slotAction: "动作",
    startHere: "从这里开始",
    slotAdd: "添加 {file}",
    slotCompare: "将 {file} 与 idle 比较",
    previewTitle: "预览",
    viewModes: "预览模式",
    modeLayers: "图层",
    modeDiff: "差异",
    modeSim: "模拟",
    viewOptions: "预览选项",
    stateOver: "{file} 叠加在 idle 上",
    stateDiff: "{file} 与 idle 的差异：{pct} %",
    zoomIn: "放大 (+)",
    zoomOut: "缩小 (−)",
    zoomFitTip: "适应预览 (0)",
    bgColor: "背景颜色",
    stackEmpty: "添加 idle 后，头像会显示在这里，并在操作时始终可见。",
    settingsTitle: "设置",
    settingsHint: "保存在 settings.ini 中。初次使用可保留默认值。",
    groupVoice: "语音",
    groupBlink: "眨眼",
    groupAction: "动作",
    groupMotion: "运动",
    generateZip: "下载 ZIP",
    exportMissing: "请先添加 idle 才能导出。",
    langLabel: "语言",
    globalOpacity: "不透明度：",
    avatarName: "头像名称（文件夹）：",
    authorName: "作者：",
    clickOrDrop: "点击或拖放",
    idleRequired: "idle 是必需的！",
    simIdle: "待机",
    simTalking: "说话",
    simAction: "动作",
    simBlink: "眨眼",
    removeBtn: "移除此精灵",
    removeDone: "精灵已移除。",
    wandHint: "点击背景使其透明。如有需要请调整容差。",
    wandTolerance: "容差：",
    wandGlobal: "此颜色的所有区域",
    wandInfo: "已删除 {n} 像素",
    wandApply: "应用",
    wandCancel: "取消",
    wandRestore: "恢复原图",
    wandRestored: "已恢复原图。",
    toolWand: "魔棒",
    toolEraser: "橡皮擦",
    toolMagic: "魔法橡皮擦",
    wandSize: "大小：",
    wandGrow: "扩大背景：",
    wandUndo: "撤销",
    zoomFit: "适应窗口",
    bgLabel: "背景：",
    bgImage: "图片",
    bgReset: "重置",
    wandRedo: "重做",
    wandKeys: "点击添加。再点或右键移除。Shift+点击叠加。Delete 移除最后一区。再点魔棒清空。",
    wandZones: "已选择 {n} 个区域",
    tutorials: "教程",
    close: "关闭",
    tutoBody: `
<h3>这个构建器有什么用？</h3>
<p>Flood Tuber Package Builder 用于为 OBS 的 Flood Tuber 插件准备头像包。它会把表情图片放到正确的文件名下，生成 <code>settings.ini</code>，并创建可直接使用的 ZIP。所有处理都在浏览器中完成，图片不会上传到服务器。</p>
<h3>角色生成器</h3>
<p>charat.me 和 picrew.me 是在线头像生成器：用脸、眼睛、嘴、服装等部件组合角色。它们可以帮你获得与构建器插槽对应的表情（张嘴、闭眼、姿势等）。</p>
<p class="tuto-links"><a href="https://charat.me/" target="_blank" rel="noreferrer">charat.me</a><a href="https://picrew.me/" target="_blank" rel="noreferrer">picrew.me</a></p>
<h3>步骤</h3>
<ol>
<li>用生成器制作图片，或使用自己的绘图。</li>
<li>把每个表情拖到对应插槽。<code>idle</code> 为必需；<code>talk_a/b/c</code> 是说话时的嘴部图片，<code>_blink</code> 版本负责说话时的眨眼。</li>
<li>点击插槽，在预览中将其图片与 idle 比较（图层和差异模式）。</li>
<li>如果背景有干扰，使用魔棒、橡皮擦或魔法橡皮擦。</li>
<li>用模拟模式测试效果。</li>
<li>调整 <code>settings.ini</code> 的值，然后下载 ZIP。</li>
<li>解压 ZIP，把头像文件夹放到 Flood Tuber 插件查找的位置（参见插件的 README）。</li>
<li>以后要继续编辑头像时，用“打开 ZIP”打开其 ZIP。</li>
</ol>`,
    generating: "正在生成 ZIP...",
    success: "ZIP 已下载！",
    extraTalk: "额外的说话图片（D、E、F）",
    talkGap: "{last} 之前缺少 {missing}：说话时，缺少的步骤会显示上一张图片。",
    animTotalOver: "{file}：{frames} 帧 {w}×{h} px 的图像约占用 {size} 显存。超过 1 GB 的部分 Flood Tuber 会截断动画。",
    animTotalNear: "{file}：{frames} 帧 {w}×{h} px 的图像约占用 {size} 显存，接近 Flood Tuber 截断动画的 1 GB 上限。",
    apngFrameOver: "{file}：解码后的单帧占用 {size}。单帧超过 256 MB 的 APNG 会被 Flood Tuber 拒绝。",
    apngFrameNear: "{file}：解码后的单帧占用 {size}，接近 Flood Tuber 拒绝 APNG 的 256 MB 上限。",
    nameInvalid: "请输入头像名称。字符 \\ / : * ? \" < > | 以及开头和结尾的空格和句点会被删除。",
    intervalError: "{section}：最小值不能大于最大值。",
    notImage: "{file}：此文件不是可读取的图像。",
    convertedPng: "{file}：已转换为 PNG。",
    mouth_mode: "嘴部模式",
    mouth_range: "音量范围 (dB)",
    targetVersion: "Flood Tuber 版本：",
    v13Named: "{files}：保持原格式。Flood Tuber 1.3.0 只会自动查找 .png 文件名：请在来源属性中手动选择这些文件。",
    v13Idle: "idle：如果没有 idle.png，Flood Tuber 1.3.0 将找不到头像文件夹。请为 idle 使用 PNG 图片。",
    v13Skipped: "{files}：不会导出。Flood Tuber 1.3.0 只使用说话图片 A 到 C。",
    animNoEdit: "GIF 或动画图像：此处无法编辑。请使用 ezgif.com 等第三方工具。",
    toolDiff: "差异橡皮擦",
    wandRef: "参照图：",
    diffLeft: "与 {ref} 不同的像素：{n} px",
    threshold: "激活阈值 (dB)",
    release_delay: "释放延迟 (ms)",
    talking_speed: "嘴部速度 (秒/帧)",
    blink_duration: "眨眼时长 (ms)",
    blink_interval_min: "最小间隔 (ms)",
    blink_interval_max: "最大间隔 (ms)",
    action_duration: "动作时长 (ms)",
    action_interval_min: "最小等待 (ms)",
    action_interval_max: "最大等待 (ms)",
    motion_type: "效果",
    motion_speed: "速度 (%)",
    motion_strength: "强度",
    reference_height: "基准高度 (px)",
    mirror: "水平镜像"
  },
  tr: {
    title: "Flood Tuber Paket Oluşturucu",
    wandBtn: "Düzenle: arka plan, silgiler, konum",
    wandTitle: "Görseli düzenle",
    wandDone: "Görsel güncellendi.",
    exportReady: "Görseller: {n}/{total}. Dışa aktarılabilir.",
    importZip: "ZIP aç",
    importTip: "Bir avatara devam et: görseller ve settings.ini",
    importConfirm: "Geçerli avatar {file} ile değiştirilsin mi? Yüklenen görseller ve ayarlar kaybolur.",
    importReplace: "Değiştir",
    importReading: "ZIP okunuyor...",
    importBad: "{file}: bu ZIP okunamıyor.",
    importTooBig: "{file}: bu ZIP burada açılamayacak kadar büyük.",
    importNoIdle: "{file}: avatar bulunamadı. ZIP bir idle görseli içermelidir.",
    importDone: "{name} açıldı. Görseller: {n}.",
    importSkipped: "Okunamadığı için atlandı: {files}.",
    importSeveral: "ZIP {count} avatar içeriyor: yalnızca bu açıldı.",
    importNoIni: "settings.ini yok: varsayılan ayarlar.",
    toolMove: "Taşı",
    toolRecover: "Geri getirme fırçası",
    hintEraser: "Şeffaf olması gereken yerlerin üzerinden geçin.",
    hintMagic: "Bir rengin üzerinden geçin: yalnızca başladığınız noktadaki renk şeffaf olur.",
    hintDiff: "Renklendirilmiş alanların üzerinden geçerek modelin piksellerini geri getirin.",
    hintMove: "Görseli sürükleyerek arkada gösterilen modelle hizalayın. Ok tuşları: 1 px, Shift ile: 10 px.",
    hintRecover: "Yanlışlıkla silinen yerlerin üzerinden geçin: orijinal pikseller geri gelir.",
    moveX: "Yatay (px):",
    moveY: "Dikey (px):",
    moveReset: "Konumu sıfırla",
    slotsTitle: "Görseller",
    slotsHint: "Yalnızca idle zorunludur. Dosyayı yuvanın herhangi bir yerine bırakın.",
    eyesOpen: "Gözler açık",
    eyesClosed: "Gözler kapalı",
    slotIdle: "Bekleme",
    slotTalk: "Konuşma",
    slotAction: "Aksiyon",
    startHere: "Buradan başlayın",
    slotAdd: "{file} ekle",
    slotCompare: "{file} görselini idle ile karşılaştır",
    previewTitle: "Önizleme",
    viewModes: "Önizleme modu",
    modeLayers: "Katmanlar",
    modeDiff: "Farklar",
    modeSim: "Simülasyon",
    viewOptions: "Önizleme seçenekleri",
    stateOver: "idle üzerinde {file}",
    stateDiff: "{file} ile idle farkı: %{pct}",
    zoomIn: "Yakınlaştır (+)",
    zoomOut: "Uzaklaştır (−)",
    zoomFitTip: "Önizlemeye sığdır (0)",
    bgColor: "Arka plan rengi",
    stackEmpty: "idle ekleyin: avatarınız burada görünür ve çalışırken görünür kalır.",
    settingsTitle: "Ayarlar",
    settingsHint: "settings.ini dosyasına kaydedilir. Başlangıç için varsayılan değerler uygundur.",
    groupVoice: "Ses",
    groupBlink: "Göz kırpma",
    groupAction: "Aksiyon",
    groupMotion: "Hareket",
    generateZip: "ZIP'i indir",
    exportMissing: "Dışa aktarmak için idle ekleyin.",
    langLabel: "Dil",
    globalOpacity: "Opaklık:",
    avatarName: "Avatar adı (klasör):",
    authorName: "Yazar:",
    clickOrDrop: "Tıklayın veya sürükleyin",
    idleRequired: "idle zorunludur!",
    simIdle: "BEKLEME",
    simTalking: "KONUŞUYOR",
    simAction: "AKSİYON",
    simBlink: "göz kırpma",
    removeBtn: "Bu sprite'ı kaldır",
    removeDone: "Sprite kaldırıldı.",
    wandHint: "Arka planı şeffaf yapmak için üzerine tıklayın. Gerekirse toleransı ayarlayın.",
    wandTolerance: "Tolerans:",
    wandGlobal: "Bu renkteki tüm alanlar",
    wandInfo: "{n} px silindi",
    wandApply: "Uygula",
    wandCancel: "İptal",
    wandRestore: "Orijinali geri yükle",
    wandRestored: "Orijinal geri yüklendi.",
    toolWand: "Sihirli değnek",
    toolEraser: "Silgi",
    toolMagic: "Sihirli silgi",
    wandSize: "Boyut:",
    wandGrow: "Arka planı genişlet:",
    wandUndo: "Geri al",
    zoomFit: "Sığdır",
    bgLabel: "Arka plan:",
    bgImage: "Resim",
    bgReset: "Sıfırla",
    wandRedo: "Yinele",
    wandKeys: "Tık ekler. İkinci tık veya sağ tık kaldırır. Shift+tık üstüne ekler. Delete sonuncuyu kaldırır. Değnek tümünü siler.",
    wandZones: "{n} bölge seçildi",
    tutorials: "Eğitimler",
    close: "Kapat",
    tutoBody: `
<h3>Bu oluşturucu ne işe yarar?</h3>
<p>Flood Tuber Package Builder, Flood Tuber OBS eklentisi için bir avatar paketi hazırlar. İfade görsellerinizi doğru dosya adlarıyla düzenler, <code>settings.ini</code> dosyasını üretir ve kullanıma hazır bir ZIP oluşturur. Her şey tarayıcınızda çalışır: hiçbir görsel bir sunucuya gönderilmez.</p>
<h3>Karakter oluşturucular</h3>
<p>charat.me ve picrew.me çevrim içi avatar oluşturuculardır: yüz, göz, ağız, kıyafet gibi parçalardan bir karakter oluşturursunuz. Oluşturucudaki ifade yuvalarına uygun görseller elde etmenize yardımcı olabilirler (açık ağız, kapalı gözler, poz…).</p>
<p class="tuto-links"><a href="https://charat.me/" target="_blank" rel="noreferrer">charat.me</a><a href="https://picrew.me/" target="_blank" rel="noreferrer">picrew.me</a></p>
<h3>Adımlar</h3>
<ol>
<li>Görsellerinizi bir oluşturucuyla hazırlayın veya kendi çizimlerinizi kullanın.</li>
<li>Her ifadeyi kendi yuvasına bırakın. <code>idle</code> zorunludur; <code>talk_a/b/c</code> konuşurken ağız görselleridir, <code>_blink</code> varyantları konuşurken göz kırpmayı yönetir.</li>
<li>Bir yuvaya tıklayarak görselini önizlemede idle ile karşılaştırın (Katmanlar ve Farklar modları).</li>
<li>Arka plan sorun çıkarıyorsa sihirli değneği, silgiyi veya sihirli silgiyi kullanın.</li>
<li>Davranışı Simülasyon modunda test edin.</li>
<li><code>settings.ini</code> değerlerini ayarlayın, ardından ZIP'i indirin.</li>
<li>ZIP'i açın ve avatar klasörünü Flood Tuber eklentisinin aradığı yere koyun (eklentinin README dosyasına bakın).</li>
<li>Bir avatara daha sonra devam etmek için "ZIP aç" ile ZIP dosyasını açın.</li>
</ol>`,
    generating: "ZIP oluşturuluyor...",
    success: "ZIP indirildi!",
    extraTalk: "Ek konuşma görselleri (D, E, F)",
    talkGap: "{last} öncesinde {missing} eksik: konuşma sırasında eksik her adım bir önceki görseli gösterir.",
    animTotalOver: "{file}: {w}×{h} px boyutunda {frames} kare yaklaşık {size} video belleği kullanır. Flood Tuber animasyonu 1 GB'ın üzerinde keser.",
    animTotalNear: "{file}: {w}×{h} px boyutunda {frames} kare yaklaşık {size} video belleği kullanır; Flood Tuber'ın animasyonu kestiği 1 GB sınırına yakın.",
    apngFrameOver: "{file}: çözülmüş tek bir kare {size} yer kaplar. Flood Tuber, bir karesi 256 MB'ı aşan APNG'yi reddeder.",
    apngFrameNear: "{file}: çözülmüş tek bir kare {size} yer kaplar; Flood Tuber'ın APNG'yi reddettiği 256 MB sınırına yakın.",
    nameInvalid: "Bir avatar adı girin. \\ / : * ? \" < > | karakterleri ile baştaki ve sondaki boşluklar ve noktalar kaldırılır.",
    intervalError: "{section}: en küçük değer en büyük değeri aşmamalıdır.",
    notImage: "{file}: bu dosya okunabilir bir görsel değil.",
    convertedPng: "{file}: PNG'ye dönüştürüldü.",
    mouth_mode: "Ağız Modu",
    mouth_range: "Ses Aralığı (dB)",
    targetVersion: "Flood Tuber sürümü:",
    v13Named: "{files}: olduğu gibi korunur. Flood Tuber 1.3.0 yalnızca .png adlarını kendiliğinden bulur: bu dosyaları kaynak özelliklerinde elle seçin.",
    v13Idle: "idle: Flood Tuber 1.3.0, idle.png olmadan avatar klasörünü bulamaz. idle için PNG görseli kullanın.",
    v13Skipped: "{files}: dışa aktarılmadı. Flood Tuber 1.3.0 yalnızca A–C konuşma görsellerini kullanır.",
    animNoEdit: "GIF veya animasyonlu görsel: düzenleme burada kullanılamaz. ezgif.com gibi üçüncü taraf bir araç kullanın.",
    toolDiff: "Fark silgisi",
    wandRef: "Model:",
    diffLeft: "{n} px {ref} görselinden farklı",
    threshold: "Aktivasyon Eşiği (dB)",
    release_delay: "Bırakma Gecikmesi (ms)",
    talking_speed: "Ağız Hızı (sn/kare)",
    blink_duration: "Kırpma Süresi (ms)",
    blink_interval_min: "Min Aralık (ms)",
    blink_interval_max: "Maks Aralık (ms)",
    action_duration: "Aksiyon Süresi (ms)",
    action_interval_min: "Min Bekleme (ms)",
    action_interval_max: "Maks Bekleme (ms)",
    motion_type: "Efekt",
    motion_speed: "Hız (%)",
    motion_strength: "Güç",
    reference_height: "Referans Yüksekliği (px)",
    mirror: "Yatay Olarak Aynala"
  }
};

// Language currently shown in the UI: 'en' | 'fr' | 'tr' | 'ja' | 'zh'.
// Changed only through setLanguage(). English is the default.
const langSelect = document.getElementById('langSelect');
let currentLang = 'en';
let appReady = false; // true once every section below has run (see the end of the file)
let viewMode = 'layers'; // preview mode: 'layers' | 'diff' | 'sim' (see setViewMode)
let selected = null; // slot compared with idle in the preview
let simulating = false;

/**
 * Switches the whole UI to `lang`.
 * Updates every [data-i18n] element, the tooltips ([data-i18n-title]) and accessible names
 * ([data-i18n-label]), the settings labels, the slots, the preview and the tutorial content.
 * @param {'en'|'fr'|'tr'|'ja'|'zh'} lang
 */
function setLanguage(lang) {
  currentLang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (translations[lang][key]) el.textContent = translations[lang][key];
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = translations[lang][el.dataset.i18nTitle];
  });
  document.querySelectorAll('[data-i18n-label]').forEach(el => {
    el.setAttribute('aria-label', translations[lang][el.dataset.i18nLabel]);
  });
  // Update settings labels
  const labelMap = {
    threshold: 'threshold',
    release_delay: 'release_delay',
    talking_speed: 'talking_speed',
    mouth_mode: 'mouth_mode',
    mouth_range: 'mouth_range',
    blink_duration: 'blink_duration',
    blink_interval_min: 'blink_interval_min',
    blink_interval_max: 'blink_interval_max',
    action_duration: 'action_duration',
    action_interval_min: 'action_interval_min',
    action_interval_max: 'action_interval_max',
    motion_type: 'motion_type',
    motion_speed: 'motion_speed',
    motion_strength: 'motion_strength',
    reference_height: 'reference_height',
    mirror: 'mirror'
  };
  Object.keys(labelMap).forEach(id => {
    const input = document.getElementById(id);
    if (input) {
      const label = input.closest('label');
      if (label && translations[lang][labelMap[id]]) {
        const textNode = Array.from(label.childNodes).find(n => n.nodeType === 3 && n.textContent.trim());
        if (textNode) textNode.textContent = translations[lang][labelMap[id]] + ' ';
      }
    }
  });
  renderTuto();
  if (appReady) {
    refreshWarnings();
    refreshSlots();
    updateViewState();
  }
  langSelect.value = lang;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
}

// The choice is remembered in this browser only. Storage can be blocked: the page works without it.
const LANG_KEY = 'floodBuilderLang';

/** First language: the last one chosen here, else the browser's, else English. */
function firstLanguage() {
  let saved = null;
  try {
    saved = localStorage.getItem(LANG_KEY);
  } catch (err) { /* storage blocked */ }
  const wanted = [saved, ...(navigator.languages || [navigator.language])];
  for (const w of wanted) {
    const code = String(w || '').slice(0, 2).toLowerCase();
    if (Object.keys(translations).includes(code)) return code;
  }
  return 'en';
}

langSelect.addEventListener('change', () => {
  setLanguage(langSelect.value);
  try {
    localStorage.setItem(LANG_KEY, langSelect.value);
  } catch (err) { /* storage blocked */ }
});

// Apply initial language
setLanguage(firstLanguage());

// ---------- Application state ----------
// Keyed by slot base name, e.g. "idle". See the data model at the top of the file.
const slots = {};
const files = {}; // name -> File written into the ZIP
const formats = {}; // name -> { kind, ext, animated, frames, w, h }
const images = {}; // name -> { img, url }

// Talk images in cycle order. A, B, C are the base; D, E, F are optional extras.
const TALK = ['talk_a', 'talk_b', 'talk_c', 'talk_d', 'talk_e', 'talk_f'];
// Every slot, in preview stacking order (idle at the bottom) and ZIP order.
// Must match the data-name attributes in index.html.
const SLOT_ORDER = ['idle', 'blink', 'action', ...TALK, ...TALK.map(n => n + '_blink')];
// Slots hidden behind the "extra talk images" option
const EXTRA_SLOTS = SLOT_ORDER.filter(n => /^talk_[def]/.test(n));

// Replaces {key} placeholders in a translated string
function fmt(text, values) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
}

// ---------- Target plugin version ----------
// Flood Tuber 1.3.0 uses talk images A to C and ignores the settings added in 1.4.0. The
// choice changes the visible slots, the visible settings, the simulation and the content of
// the ZIP. It never changes an image or its extension.
const targetSelect = document.getElementById('targetVersion');
const is13 = () => targetSelect.value === '1.3.0';
// Talk images and slots that exist in the chosen version
const activeTalk = () => (is13() ? TALK.slice(0, 3) : TALK);
const activeSlots = () => (is13() ? SLOT_ORDER.filter(n => !EXTRA_SLOTS.includes(n)) : SLOT_ORDER);

// File name written into the ZIP: imposed base name + extension of the real format, for
// every target version. Flood Tuber 1.3.0 names everything .png in its own exports: a GIF
// named .png is broken, so do not do the same here.
function outName(name) {
  return `${name}.${formats[name] ? formats[name].ext : 'png'}`;
}

// The editing tools work on one still image and save a PNG: they are not offered for a
// GIF or an animated file, which would lose its animation.
function canEdit(name) {
  const f = formats[name];
  return !!f && !f.animated && f.kind !== 'gif';
}

// ---------- Image formats ----------
// Flood Tuber 1.4.0 looks up each slot as .png, then .apng, .gif, .webp, and keeps the
// extension of a GIF, WebP or APNG (a GIF animates only when the name ends in .gif).
// The extension written here comes from the file signature, never from the dropped name.

/**
 * Identifies a PNG / APNG / GIF / WebP file from its first bytes and counts its frames.
 * @param {Uint8Array} b  whole file
 * @returns {{kind: string, ext: string, animated: boolean, frames: number, w: number, h: number}|null}
 *          null when the file is none of these formats (JPEG, BMP…)
 */
function sniffImage(b) {
  const be32 = i => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  const le16 = i => b[i] | (b[i + 1] << 8);
  const le24 = i => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  const le32 = i => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const tag = i => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);

  // PNG / APNG: an acTL chunk before the first IDAT marks an animation
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && PNG_SIG.every((v, i) => b[i] === v)) {
    let w = 0, h = 0, frames = 1, animated = false;
    let pos = 8;
    while (pos + 12 <= b.length) {
      const len = be32(pos);
      const type = tag(pos + 4);
      if (type === 'IHDR') { w = be32(pos + 8); h = be32(pos + 12); }
      else if (type === 'acTL') { frames = Math.max(1, be32(pos + 8)); animated = frames > 1; }
      else if (type === 'IDAT' || type === 'IEND') break;
      pos += 12 + len;
    }
    // Same rule as GIF and WebP: the extension is the format Flood Tuber 1.4.0 looks up.
    // An animated PNG is .apng even when the dropped file was named .png.
    const ext = animated ? 'apng' : 'png';
    return { kind: 'png', ext, animated, frames, w, h };
  }

  // GIF: count the image descriptors
  if (b.length >= 13 && (tag(0) + String.fromCharCode(b[4], b[5])).match(/^GIF8[79]a$/)) {
    const w = le16(6), h = le16(8);
    let pos = 13 + ((b[10] & 0x80) ? 3 * (1 << ((b[10] & 7) + 1)) : 0);
    let frames = 0;
    const skipBlocks = () => {
      while (pos < b.length) {
        const size = b[pos++];
        if (size === 0) break;
        pos += size;
      }
    };
    while (pos < b.length) {
      const block = b[pos];
      if (block === 0x21) { pos += 2; skipBlocks(); }
      else if (block === 0x2c) {
        frames++;
        const packed = b[pos + 9];
        pos += 10 + ((packed & 0x80) ? 3 * (1 << ((packed & 7) + 1)) : 0);
        pos++; // LZW minimum code size
        skipBlocks();
      } else break; // 0x3B trailer, or damaged data
    }
    frames = Math.max(1, frames);
    return { kind: 'gif', ext: 'gif', animated: frames > 1, frames, w, h };
  }

  // WebP: the VP8X header carries the animation flag, each ANMF chunk is one frame
  if (b.length >= 16 && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    let w = 0, h = 0, frames = 0, animated = false;
    let pos = 12;
    while (pos + 8 <= b.length) {
      const type = tag(pos);
      const size = le32(pos + 4);
      if (type === 'VP8X') {
        animated = (b[pos + 8] & 0x02) !== 0;
        w = le24(pos + 12) + 1;
        h = le24(pos + 15) + 1;
      } else if (type === 'ANMF') frames++;
      pos += 8 + size + (size & 1);
    }
    frames = Math.max(1, frames);
    return { kind: 'webp', ext: 'webp', animated: animated && frames > 1, frames, w, h };
  }

  return null;
}

/**
 * Re-encodes any image the browser can decode (JPEG, BMP…) as a real PNG.
 * @param {File} file
 * @returns {Promise<Blob|null>} null when the file is not a readable image
 */
function reencodeAsPng(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      c.toBlob(blob => resolve(blob), 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

const slotElements = document.querySelectorAll('.slot');
const stack = document.getElementById('stack');
const stackEmpty = document.getElementById('stackEmpty');
const statusEl = document.getElementById('status');

// Shows a status message; tone = '' | 'busy' | 'ok' | 'bad' (colours defined in style.css)
function setStatus(text, tone = '') {
  statusEl.textContent = text;
  statusEl.className = tone ? `is-${tone}` : '';
}

// Setup drop zones
slotElements.forEach(slot => {
  const name = slot.dataset.name;
  const dropzone = slot.querySelector('.dropzone');
  const input = slot.querySelector('input[type="file"]');

  slots[name] = { dropzone, input, slot, wandBtn: null, removeBtn: null };

  // Magic wand button in the slot header (visible once an image is loaded)
  const wandBtn = document.createElement('button');
  wandBtn.type = 'button';
  wandBtn.className = 'wand';
  wandBtn.hidden = true;
  wandBtn.dataset.i18nTitle = 'wandBtn';
  wandBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"></path><path d="m14 7 3 3"></path><path d="M5 6v4"></path><path d="M19 14v4"></path><path d="M10 2v2"></path><path d="M7 8H3"></path><path d="M21 16h-4"></path><path d="M11 3H9"></path></svg><span class="sr" data-i18n="wandBtn"></span>`;
  wandBtn.addEventListener('click', e => {
    e.stopPropagation(); // don't open the slot's file picker
    openWand(name);
  });
  slot.querySelector('.slot-head').appendChild(wandBtn);
  slots[name].wandBtn = wandBtn;

  // Red cross: empties the slot (the sprite leaves the preview and the ZIP)
  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'wand remove';
  removeBtn.hidden = true;
  removeBtn.dataset.i18nTitle = 'removeBtn';
  removeBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg><span class="sr" data-i18n="removeBtn">Remove this sprite</span>`;
  removeBtn.addEventListener('click', e => {
    e.stopPropagation(); // don't open the slot's file picker
    clearSlot(name);
  });
  slot.querySelector('.slot-head').appendChild(removeBtn);
  slots[name].removeBtn = removeBtn;

  // Shown instead of the wand button when the file cannot be edited here (see canEdit)
  const note = document.createElement('p');
  note.className = 'slot-note';
  note.hidden = true;
  note.dataset.i18n = 'animNoEdit';
  note.textContent = translations[currentLang].animNoEdit;
  slot.appendChild(note);
  slots[name].note = note;

  // An empty slot opens the file dialog. A filled one is compared with idle in the preview:
  // its file is replaced by dropping another one, or by removing it first.
  // The dropzone is a <button>: Enter and Space send a click too.
  slot.addEventListener('click', e => {
    if (e.target === input) return;
    if (files[name]) selectSlot(name);
    else input.click();
  });

  // The whole slot accepts the drop, header and margins included
  slot.addEventListener('dragover', e => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  slot.addEventListener('dragleave', e => {
    if (!slot.contains(e.relatedTarget)) dropzone.classList.remove('dragover');
  });
  slot.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    // No MIME filter: .apng often has an empty type. loadFile() checks the content.
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (isZip(file)) importZip(file);
    else loadFile(name, file);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) loadFile(name, input.files[0]);
  });
});

// A ZIP can be dropped anywhere. Any other file dropped next to a slot is ignored: without
// this, the browser opens the file in place of the page and the work in progress is lost.
const isZip = file => /\.zip$/i.test(file.name) || /zip/.test(file.type);
const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
window.addEventListener('dragover', e => {
  if (e.defaultPrevented || !hasFiles(e)) return; // already accepted by a slot
  e.preventDefault();
  const zip = Array.from(e.dataTransfer.items || []).some(i => /zip/.test(i.type));
  e.dataTransfer.dropEffect = zip ? 'copy' : 'none';
});
window.addEventListener('drop', e => {
  if (e.defaultPrevented || !hasFiles(e)) return; // already handled by a slot
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (file && isZip(file) && !document.querySelector('dialog[open]')) importZip(file);
});

/**
 * The only place that fills `files`, `formats` and `images` for a slot.
 * Called by drag-and-drop, the file picker, and the magic wand (to store the edited PNG).
 * Reads the real format from the file signature. PNG, APNG, GIF and WebP are kept
 * byte for byte; anything else (JPEG, BMP…) is re-encoded as a PNG.
 * @param {string} name  slot base name, e.g. "talk_a"
 * @param {File}   file  the image to store
 * @param {boolean} [edited]  true when it comes from the editor: the original is then kept
 * @returns {Promise<boolean>} false when the image cannot be read
 */
async function loadFile(name, file, edited = false) {
  const shown = file.name || name;
  const fail = () => setStatus(fmt(translations[currentLang].notImage, { file: shown }), 'bad');

  let info;
  try {
    info = sniffImage(new Uint8Array(await file.arrayBuffer()));
  } catch (err) {
    fail();
    return false;
  }

  let converted = false;
  if (!info) {
    const blob = await reencodeAsPng(file);
    if (!blob) {
      fail();
      return false;
    }
    file = new File([blob], `${name}.png`, { type: 'image/png' });
    info = { kind: 'png', ext: 'png', animated: false, frames: 1, w: 0, h: 0 };
    converted = true;
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  return new Promise(resolve => {
    img.onload = () => {
      if (!edited) { // a new image: "Restore original" must not bring the previous one back
        delete originals[name];
        delete sources[name];
      }
      if (images[name]) URL.revokeObjectURL(images[name].url);
      files[name] = file;
      formats[name] = { ...info, w: info.w || img.naturalWidth, h: info.h || img.naturalHeight };
      images[name] = { img, url };
      dirty = true;
      const { dropzone, slot } = slots[name];
      dropzone.innerHTML = `<img src="${url}" alt="">`;
      selected = name; // show what has just been added or edited
      slot.classList.add('filled');
      slots[name].wandBtn.hidden = !canEdit(name);
      slots[name].note.hidden = canEdit(name);
      slots[name].removeBtn.hidden = false;
      updateExtraSlots();
      updatePreview();
      refreshWarnings();
      if (converted) setStatus(fmt(translations[currentLang].convertedPng, { file: shown }), 'ok');
      resolve(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail();
      resolve(false);
    };
    img.src = url;
  });
}

/**
 * Empties a slot: drops its sprite from `files`, `formats`, `images` and `originals`,
 * resets the thumbnail and refreshes the preview. Called by the red cross in the slot header.
 * @param {string} name  slot base name, e.g. "talk_a"
 */
function clearSlot(name) {
  if (images[name]) URL.revokeObjectURL(images[name].url);
  delete images[name];
  delete files[name];
  delete formats[name];
  delete originals[name];
  delete sources[name];
  const { dropzone, slot, input, wandBtn, removeBtn, note } = slots[name];
  dropzone.innerHTML = '<span class="hint"></span>'; // text set by refreshSlots()
  slot.classList.remove('filled');
  if (selected === name) selected = null;
  note.hidden = true;
  wandBtn.hidden = true;
  removeBtn.hidden = true;
  input.value = ''; // so picking the same file again still fires "change"
  dirty = true;
  updatePreview();
  refreshWarnings();
  setStatus(translations[currentLang].removeDone, 'ok');
}

// ---------- Extra talk images (D, E, F) ----------
// Hidden by default, like in the plugin. They stay visible while one of them holds an image.
const extraToggle = document.getElementById('extraTalk');

function updateExtraSlots() {
  if (EXTRA_SLOTS.some(n => files[n])) extraToggle.checked = true;
  extraToggle.closest('label').hidden = is13(); // D, E, F do not exist in 1.3.0
  EXTRA_SLOTS.forEach(n => {
    slots[n].slot.hidden = is13() || !extraToggle.checked;
  });
}
extraToggle.addEventListener('change', () => {
  updateExtraSlots();
  refreshSlots();
});
updateExtraSlots();

/**
 * Applies the target plugin version to the page: hides what the version does not have,
 * then refreshes the file names, the preview and the warnings. Nothing is deleted:
 * switching back to 1.4.0 brings everything back.
 */
function applyTarget() {
  document.querySelectorAll('[data-since="1.4.0"]').forEach(el => {
    el.hidden = is13();
  });
  updateExtraSlots();
  updatePreview();
  refreshWarnings();
}
targetSelect.addEventListener('change', applyTarget);

/**
 * Refreshes everything in the slots that depends on the files, the selection, the language
 * or the target version, then the export line and its button.
 */
function refreshSlots() {
  const t = translations[currentLang];
  const first = !SLOT_ORDER.some(n => files[n]); // nothing loaded yet: point at idle
  SLOT_ORDER.forEach(n => {
    const { slot, dropzone } = slots[n];
    const on = !!files[n];
    const file = on ? outName(n) : n;
    slot.querySelector('.slot-name').textContent = file;
    slot.classList.toggle('selected', on && n === selected);
    slot.classList.toggle('start', first && n === 'idle');
    const label = fmt(on ? t.slotCompare : t.slotAdd, { file });
    dropzone.setAttribute('aria-label', label);
    if (on) dropzone.setAttribute('aria-pressed', String(n === selected));
    else dropzone.removeAttribute('aria-pressed');
    const hint = dropzone.querySelector('.hint');
    if (hint) hint.textContent = first && n === 'idle' ? t.startHere : t.clickOrDrop;
  });
  const visible = activeSlots().filter(n => !slots[n].slot.hidden);
  const ready = !!files.idle;
  document.getElementById('exportState').textContent = ready
    ? fmt(t.exportReady, { n: visible.filter(n => files[n]).length, total: visible.length })
    : t.exportMissing;
  document.getElementById('generateZip').disabled = !ready;
}

// ---------- Warnings ----------
// Limits of the plugin's animation decoder. Every frame becomes a full-size RGBA texture.
const APNG_FRAME_LIMIT = 256 * 1024 * 1024; // one decoded frame (width x height x 4): APNG refused above
const ANIM_TOTAL_LIMIT = 1024 * 1024 * 1024; // all frames: animation cut above
const NEAR_LIMIT = 0.8; // warn from 80 % of a limit

function formatBytes(n) {
  const fr = currentLang === 'fr';
  if (n >= 1024 * 1024 * 1024) {
    const gb = (n / (1024 * 1024 * 1024)).toFixed(2);
    return fr ? gb.replace('.', ',') + ' Go' : gb + ' GB';
  }
  return Math.round(n / (1024 * 1024)) + (fr ? ' Mo' : ' MB');
}

/**
 * Rebuilds the warning list under the slots: gaps in the talk cycle and animated files
 * that exceed, or come close to, the plugin's memory limits. Warnings never block the export.
 */
function refreshWarnings() {
  const t = translations[currentLang];
  const msgs = [];

  // Talk cycle: runs from A to the last image defined; a missing step shows the previous image
  const talk = activeTalk();
  let last = -1;
  talk.forEach((n, i) => { if (files[n]) last = i; });
  const missing = talk.slice(0, Math.max(0, last)).filter(n => !files[n]);
  if (missing.length) msgs.push(fmt(t.talkGap, { missing: missing.join(', '), last: talk[last] }));

  // Flood Tuber 1.3.0: what it does not load by itself, and what the export leaves out
  if (is13()) {
    const named = activeSlots().filter(n => formats[n] && formats[n].ext !== 'png');
    if (named.includes('idle')) msgs.push(t.v13Idle);
    if (named.length) msgs.push(fmt(t.v13Named, { files: named.map(outName).join(', ') }));
    const skipped = EXTRA_SLOTS.filter(n => files[n]);
    if (skipped.length) msgs.push(fmt(t.v13Skipped, { files: skipped.join(', ') }));
  }

  activeSlots().forEach(name => {
    const f = formats[name];
    if (!f || !f.animated) return;
    const frame = f.w * f.h * 4;
    const total = frame * f.frames;
    const file = outName(name);
    if (f.kind === 'png' && frame > APNG_FRAME_LIMIT * NEAR_LIMIT) {
      msgs.push(fmt(frame > APNG_FRAME_LIMIT ? t.apngFrameOver : t.apngFrameNear, { file, size: formatBytes(frame) }));
    }
    if (total > ANIM_TOTAL_LIMIT * NEAR_LIMIT) {
      msgs.push(fmt(total > ANIM_TOTAL_LIMIT ? t.animTotalOver : t.animTotalNear,
        { file, frames: f.frames, w: f.w, h: f.h, size: formatBytes(total) }));
    }
  });

  const box = document.getElementById('warnings');
  box.innerHTML = '';
  msgs.forEach(m => {
    const li = document.createElement('li');
    li.textContent = m;
    box.appendChild(li);
  });
  box.hidden = msgs.length === 0;
}

// ---------- Preview zoom ----------
// preview.zoom = 0 fits the whole stack in the viewer; any other value is the on-screen
// scale (1 = real image size). preview.scale is the scale actually displayed.
const preview = { zoom: 0, scale: 1, nw: 0, nh: 0 };
const previewViewer = document.getElementById('previewViewer');
const previewZoomLabel = document.getElementById('previewZoomLabel');
const PREVIEW_PAD = 16; // must match the .viewer padding in style.css

// Sizes the stack from the base layer's natural size and the viewer's current size
function applyPreviewZoom() {
  if (!preview.nw) {
    stack.style.width = '';
    stack.style.height = '';
    preview.scale = 1;
    previewZoomLabel.textContent = '100 %';
    return;
  }
  const fit = Math.min(
    (previewViewer.clientWidth - 2 * PREVIEW_PAD) / preview.nw,
    (previewViewer.clientHeight - 2 * PREVIEW_PAD) / preview.nh
  );
  preview.scale = preview.zoom || Math.max(0.05, fit);
  stack.style.width = Math.round(preview.nw * preview.scale) + 'px';
  stack.style.height = Math.round(preview.nh * preview.scale) + 'px';
  previewZoomLabel.textContent = Math.round(preview.scale * 100) + ' %';
}

function zoomPreview(factor) {
  preview.zoom = Math.min(8, Math.max(0.05, preview.scale * factor));
  applyPreviewZoom();
}

function fitPreview() {
  preview.zoom = 0;
  applyPreviewZoom();
}

document.getElementById('previewZoomIn').addEventListener('click', () => zoomPreview(1.25));
document.getElementById('previewZoomOut').addEventListener('click', () => zoomPreview(1 / 1.25));
document.getElementById('previewZoomFit').addEventListener('click', fitPreview);
window.addEventListener('resize', applyPreviewZoom);

// Ctrl + wheel over the preview zooms it (the page itself does not zoom)
previewViewer.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  zoomPreview(e.deltaY < 0 ? 1.1 : 1 / 1.1);
}, { passive: false });

// Keys + / - / 0 zoom the preview, unless the editor is open or a field has focus
document.addEventListener('keydown', e => {
  if (wandDialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomPreview(1.25); }
  else if (e.key === '-') { e.preventDefault(); zoomPreview(1 / 1.25); }
  else if (e.key === '0') { e.preventDefault(); fitPreview(); }
});

// ---------- Preview background (to check missing pixels) ----------
// Painted on the stack, so it sits exactly behind the sprite: any transparent pixel that
// should have been filled shows up against it. Colour and image can be combined.
const previewBgColor = document.getElementById('previewBgColor');
const previewBgFile = document.getElementById('previewBgFile');
let previewBgUrl = null;

previewBgColor.addEventListener('input', () => {
  stack.style.backgroundColor = previewBgColor.value;
});
document.getElementById('previewBgImage').addEventListener('click', () => previewBgFile.click());
previewBgFile.addEventListener('change', () => {
  const file = previewBgFile.files[0];
  if (!file) return;
  if (previewBgUrl) URL.revokeObjectURL(previewBgUrl);
  previewBgUrl = URL.createObjectURL(file);
  stack.style.backgroundImage = `url("${previewBgUrl}")`;
  stack.style.backgroundSize = 'cover';
  stack.style.backgroundPosition = 'center';
  previewBgFile.value = ''; // so the same file can be picked again
});
document.getElementById('previewBgReset').addEventListener('click', () => {
  stack.style.backgroundColor = '';
  stack.style.backgroundImage = '';
  stack.style.backgroundSize = '';
  stack.style.backgroundPosition = '';
  previewBgColor.value = '#ffffff';
  if (previewBgUrl) {
    URL.revokeObjectURL(previewBgUrl);
    previewBgUrl = null;
  }
});

/**
 * Rebuilds the preview stack from `images`: one <img> per loaded slot of the target version,
 * in SLOT_ORDER. applyView() then chooses which ones are shown. idle sets the size of the
 * stack (or the first image loaded while idle is missing). Must be called after any change
 * to `images`.
 */
function updatePreview() {
  stack.innerHTML = '';
  const names = activeSlots().filter(n => images[n]);
  names.forEach(name => {
    const layerImg = document.createElement('img');
    layerImg.src = images[name].url;
    layerImg.alt = outName(name);
    layerImg.dataset.name = name;
    stack.appendChild(layerImg);
  });
  stackEmpty.hidden = names.length > 0;

  preview.nw = names.length ? images[names[0]].img.naturalWidth : 0;
  preview.nh = names.length ? images[names[0]].img.naturalHeight : 0;
  applyPreviewZoom();
  if (!images.idle && viewMode !== 'layers') setViewMode('layers'); // the other modes need idle
  else applyView();
}

// The slot shown over idle: the selected one, or null when it is idle or is not in this version
function comparedSlot() {
  return selected && selected !== 'idle' && images[selected] && activeSlots().includes(selected)
    ? selected : null;
}

/** Shows the images for the current mode and selection. During a simulation, simTick() does it. */
function applyView() {
  const over = comparedSlot();
  const opacity = document.getElementById('globalOpacity').value / 100;
  // Without idle and without a selection, the first image is shown
  const base = images.idle ? 'idle' : over ? null : activeSlots().find(n => images[n]);
  if (!simulating) {
    stack.querySelectorAll('img').forEach(img => {
      const n = img.dataset.name;
      img.style.display = n === base || n === over ? 'block' : 'none';
      img.style.opacity = n === over && base ? opacity : 1;
    });
  }
  document.querySelectorAll('.view-mode').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === viewMode));
    b.disabled = !images.idle;
  });
  document.getElementById('globalOpacity').disabled = viewMode !== 'layers' || !over;
  refreshSlots();
  renderDiff(); // also refreshes the state line
}

/** @param {'layers'|'diff'|'sim'} mode */
function setViewMode(mode) {
  if (simulating && mode !== 'sim') stopSimulation();
  viewMode = mode;
  if (mode === 'sim' && !simulating) startSimulation();
  applyView();
}

// Click on a filled slot. A simulation shows every image in turn: leave it to compare one.
function selectSlot(name) {
  selected = name;
  if (viewMode === 'sim') setViewMode('layers');
  else applyView();
}

document.querySelectorAll('.view-mode').forEach(b => {
  b.addEventListener('click', () => setViewMode(b.dataset.mode));
});
document.getElementById('globalOpacity').addEventListener('input', applyView);

// Small screens: opacity, zoom and background are folded behind this button
const optionsBtn = document.getElementById('viewOptions');
optionsBtn.addEventListener('click', () => {
  const open = document.getElementById('previewTools').classList.toggle('open');
  optionsBtn.setAttribute('aria-expanded', String(open));
});

// Text above the preview: what is on screen
let diffPercent = 0;
const viewState = document.getElementById('viewState');
function updateViewState() {
  const t = translations[currentLang];
  const over = comparedSlot();
  let text = '';
  if (simulating) text = simStateText();
  else if (over && images.idle) {
    text = fmt(viewMode === 'diff' ? t.stateDiff : t.stateOver, { file: over, pct: diffPercent.toFixed(1) });
  } else {
    const shown = over || activeSlots().find(n => images[n]);
    if (shown) text = shown;
  }
  if (viewState.textContent !== text) viewState.textContent = text;
}

// ---------- Difference view ----------
// The selected image is compared with idle, on its own: the plugin shows one image at a time.
// Each pixel that differs is painted in a strong colour; the unchanged idle is shown faintly.
const DIFF_TOLERANCE = 40;          // largest channel difference (0-255) still counted as equal
const DIFF_COLOR = [255, 40, 140];  // colour of the differing pixels

// Pixels of `img` drawn into a W x H box the way object-fit: contain does in the preview
function layerPixels(img, W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const s = Math.min(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return ctx.getImageData(0, 0, W, H).data;
}

// Rebuilds the difference canvas over the stack (no-op when the mode is off)
function renderDiff() {
  stack.querySelectorAll('canvas.diff-canvas').forEach(c => c.remove());
  const on = viewMode === 'diff' && !!images.idle;
  stack.classList.toggle('diff-on', on);
  diffPercent = 0;
  if (!on) {
    updateViewState();
    return;
  }

  const ref = images.idle.img;
  const W = ref.naturalWidth;
  const H = ref.naturalHeight;
  const idle = layerPixels(ref, W, H);
  const over = comparedSlot();
  const comp = over ? layerPixels(images[over].img, W, H) : idle;

  const out = new ImageData(W, H);
  const o = out.data;
  let diff = 0;
  for (let i = 0; i < o.length; i += 4) {
    const ia = idle[i + 3];      // reference alpha, 0..255
    const ca = comp[i + 3];      // compared alpha, 0..255
    if (ia < 8 && ca < 8) continue; // empty on both sides: stays transparent

    let d;
    if (ia >= 8 && ca >= 8) {
      d = Math.max(
        Math.abs(ca - ia),
        Math.abs(comp[i] - idle[i]),
        Math.abs(comp[i + 1] - idle[i + 1]),
        Math.abs(comp[i + 2] - idle[i + 2])
      );
    } else {
      d = 255; // only one side has a pixel here
    }

    if (d > DIFF_TOLERANCE) {
      o[i] = DIFF_COLOR[0];
      o[i + 1] = DIFF_COLOR[1];
      o[i + 2] = DIFF_COLOR[2];
      o[i + 3] = 255;
      diff++;
    } else {
      const grey = idle[i] * 0.3 + idle[i + 1] * 0.59 + idle[i + 2] * 0.11;
      o[i] = o[i + 1] = o[i + 2] = grey;
      o[i + 3] = 70;
    }
  }

  const c = document.createElement('canvas');
  c.className = 'diff-canvas';
  c.width = W;
  c.height = H;
  c.getContext('2d').putImageData(out, 0, 0);
  stack.appendChild(c);

  diffPercent = 100 * diff / (W * H);
  updateViewState();
}

// ---------- Avatar name ----------
/**
 * Same rule as the plugin for the avatar folder name: drop control characters and
 * \ / : * ? " < > |, then spaces and dots at both ends. Accents and non-Latin
 * characters are kept. An empty result means the name is refused.
 * @param {string} raw
 * @returns {string}
 */
function cleanAvatarName(raw) {
  return raw.replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g, '').replace(/^[ .]+|[ .]+$/g, '');
}

const avatarNameInput = document.getElementById('avatarName');
avatarNameInput.addEventListener('change', () => {
  avatarNameInput.value = cleanAvatarName(avatarNameInput.value);
});

// ---------- Settings values ----------
// Ranges and number formats of the plugin. `dec` = decimals always written, otherwise integer.
const SETTING_RULES = {
  threshold: { min: -60, max: 0, dec: 1 },
  release_delay: { min: 0, max: 2000 },
  talking_speed: { min: 0.01, max: 1, dec: 2 },
  mouth_range: { min: 1, max: 60 },
  blink_duration: { min: 0 },
  blink_interval_min: { min: 0 },
  blink_interval_max: { min: 0 },
  action_duration: { min: 0 },
  action_interval_min: { min: 0 },
  action_interval_max: { min: 0 },
  motion_speed: { min: 0, max: 500 },
  motion_strength: { min: 0, max: 50 },
  reference_height: { min: 64, max: 4096 }
};

/**
 * Brings a numeric setting back into its range and format, writes it back into the
 * field and returns the text for settings.ini. An unreadable value becomes the default.
 * @param {string} id  input id
 * @returns {string}
 */
function normalizeSetting(id) {
  const input = document.getElementById(id);
  const rule = SETTING_RULES[id];
  let v = parseFloat(input.value);
  if (!Number.isFinite(v)) v = parseFloat(input.defaultValue);
  if (rule.min !== undefined) v = Math.max(rule.min, v);
  if (rule.max !== undefined) v = Math.min(rule.max, v);
  let text;
  if (rule.dec) {
    // At most 3 decimals, and always at least `dec` of them ("-30" -> "-30.0")
    const [whole, frac = ''] = String(Number(v.toFixed(3))).split('.');
    text = `${whole}.${frac.padEnd(rule.dec, '0')}`;
  } else {
    text = String(Math.round(v));
  }
  input.value = text;
  return text;
}

Object.keys(SETTING_RULES).forEach(id => {
  document.getElementById(id).addEventListener('change', () => normalizeSetting(id));
});

/**
 * Serialises the settings form into the text of settings.ini.
 * Sections and keys are read as written by Flood Tuber: [General], [Audio], [Blink],
 * [Action], [Motion]. Text values stay in English whatever the interface language.
 * `mirror` and the three [Motion] keys are always written: when a settings.ini exists
 * without them, the plugin resets them to its defaults.
 * For Flood Tuber 1.3.0, the keys added in 1.4.0 are not written.
 * @param {string} name  cleaned avatar name
 * @returns {string} the text of settings.ini
 */
function generateSettingsIni(name) {
  const num = normalizeSetting;
  const get = id => document.getElementById(id).value;
  const v14 = !is13(); // keys added in 1.4.0 are left out for 1.3.0

  const sections = [
    ['General', [
      `name=${name}`,
      `author=${get('author').trim()}`,
      `mirror=${document.getElementById('mirror').checked ? 'true' : 'false'}`
    ]],
    ['Audio', [
      `threshold=${num('threshold')}`,
      `release_delay=${num('release_delay')}`,
      ...(v14 ? [
        `talking_speed=${num('talking_speed')}`,
        `mouth_mode=${get('mouth_mode')}`,
        `mouth_range=${num('mouth_range')}`
      ] : [])
    ]],
    ['Blink', [
      `duration=${num('blink_duration')}`,
      `interval_min=${num('blink_interval_min')}`,
      `interval_max=${num('blink_interval_max')}`
    ]],
    ['Action', [
      `duration=${num('action_duration')}`,
      `interval_min=${num('action_interval_min')}`,
      `interval_max=${num('action_interval_max')}`
    ]],
    ['Motion', [
      `type=${get('motion_type')}`,
      `speed=${num('motion_speed')}`,
      `strength=${num('motion_strength')}`,
      ...(v14 ? [`reference_height=${num('reference_height')}`] : [])
    ]]
  ];
  return sections.map(([title, lines]) => `[${title}]\n${lines.join('\n')}\n`).join('\n');
}

// ZIP export: requires a valid avatar name, the idle image and coherent intervals, then
// writes <avatar name>/<slot files> and settings.ini into a JSZip archive and downloads it.
document.getElementById('generateZip').addEventListener('click', async () => {
  const btn = document.getElementById('generateZip');
  const loader = document.getElementById('loader');
  const t = translations[currentLang];

  const avatarName = cleanAvatarName(avatarNameInput.value);
  avatarNameInput.value = avatarName;
  if (!avatarName) {
    setStatus(t.nameInvalid, 'bad');
    avatarNameInput.focus();
    return;
  }

  if (!files.idle) {
    setStatus(t.idleRequired, 'bad');
    return;
  }

  // interval_min must not exceed interval_max
  for (const [section, prefix] of [[t.groupBlink, 'blink'], [t.groupAction, 'action']]) {
    const min = Number(normalizeSetting(`${prefix}_interval_min`));
    const max = Number(normalizeSetting(`${prefix}_interval_max`));
    if (min > max) {
      setStatus(fmt(t.intervalError, { section }), 'bad');
      document.getElementById(`${prefix}_interval_min`).focus();
      return;
    }
  }

  btn.disabled = true;
  loader.hidden = false;
  setStatus(t.generating, 'busy');

  try {
    const zip = new JSZip();
    const folder = zip.folder(avatarName);

    // One file per slot: imposed base name, extension of the real format, content untouched
    for (const name of activeSlots()) {
      if (files[name]) folder.file(outName(name), files[name]);
    }

    folder.file('settings.ini', generateSettingsIni(avatarName));

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${avatarName}_FloodTuber.zip`;
    a.click();
    URL.revokeObjectURL(url);

    dirty = false; // work has been downloaded in the ZIP
    setStatus(t.success, 'ok');
  } catch (err) {
    setStatus('Error: ' + err.message, 'bad');
  } finally {
    loader.hidden = true;
    btn.disabled = !files.idle;
  }
});

// ---------- ZIP import ----------
// Reopens a package: one made here, or any ZIP that holds a Flood Tuber avatar folder.
// The ZIP may come from someone else: sizes are measured while unpacking (the sizes written
// in a ZIP can lie), only the known file names are read, and texts are never used as HTML.
const IMPORT_MAX = {
  zip: 300 * 1024 * 1024,   // the ZIP itself
  file: 150 * 1024 * 1024,  // one unpacked image
  total: 600 * 1024 * 1024, // all unpacked images
  ini: 256 * 1024,
  entries: 5000,
  pixels: 8192 * 8192       // one image, width x height
};
// Same lookup order as Flood Tuber 1.4.0
const IMPORT_EXT = ['png', 'apng', 'gif', 'webp'];

class ImportError extends Error {} // message = key of the translation to show

/** Unpacks one entry, and stops as soon as it exceeds `max` bytes. */
function unpack(entry, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const stream = entry.internalStream('uint8array');
    stream.on('data', chunk => {
      size += chunk.length;
      if (size > max) {
        stream.pause();
        reject(new ImportError('importTooBig'));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(new Blob(chunks)));
    stream.resume();
  });
}

/** Text of a settings.ini -> { "section.key": value }, names in lower case. */
function parseIni(text) {
  const values = {};
  let section = '';
  text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach(raw => {
    const line = raw.trim();
    if (!line || line[0] === ';' || line[0] === '#') return;
    const head = line.match(/^\[(.+)\]$/);
    if (head) {
      section = head[1].trim().toLowerCase();
      return;
    }
    const eq = line.indexOf('=');
    if (eq > 0) values[`${section}.${line.slice(0, eq).trim().toLowerCase()}`] = line.slice(eq + 1).trim();
  });
  return values;
}

// Key of settings.ini -> field of the form
const INI_FIELDS = {
  'audio.threshold': 'threshold',
  'audio.release_delay': 'release_delay',
  'audio.talking_speed': 'talking_speed',
  'audio.mouth_mode': 'mouth_mode',
  'audio.mouth_range': 'mouth_range',
  'blink.duration': 'blink_duration',
  'blink.interval_min': 'blink_interval_min',
  'blink.interval_max': 'blink_interval_max',
  'action.duration': 'action_duration',
  'action.interval_min': 'action_interval_min',
  'action.interval_max': 'action_interval_max',
  'motion.type': 'motion_type',
  'motion.speed': 'motion_speed',
  'motion.strength': 'motion_strength',
  'motion.reference_height': 'reference_height'
};
const INI_14 = ['audio.talking_speed', 'audio.mouth_mode', 'audio.mouth_range', 'motion.reference_height'];

/** Fills the form. A missing or unreadable value becomes the default of the form. */
function applyIni(ini) {
  Object.entries(INI_FIELDS).forEach(([key, id]) => {
    const field = document.getElementById(id);
    if (field.tagName === 'SELECT') {
      const wanted = (ini[key] || '').toLowerCase();
      const options = Array.from(field.options);
      field.value = (options.find(o => o.value.toLowerCase() === wanted) ||
                     options.find(o => o.defaultSelected) || options[0]).value;
    } else {
      field.value = ini[key] === undefined ? field.defaultValue : ini[key];
      normalizeSetting(id);
    }
  });
  const mirror = (ini['general.mirror'] || '').toLowerCase();
  document.getElementById('mirror').checked = mirror === 'true' || (parseInt(mirror, 10) || 0) !== 0;
  document.getElementById('author').value = ini['general.author'] || '';
}

/** True when the browser can display the image. */
function canDisplay(blob) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    const end = ok => {
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    img.onload = () => end(true);
    img.onerror = () => end(false);
    img.src = url;
  });
}

/**
 * Reads a ZIP without changing the page.
 * @returns {Promise<{name, ini, sprites: {name, file, ext}[], skipped: string[], count: number}>}
 */
async function readPackage(file) {
  if (file.size > IMPORT_MAX.zip) throw new ImportError('importTooBig');
  let zip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch (err) {
    throw new ImportError('importBad');
  }
  const entries = Object.values(zip.files).filter(e => !e.dir);
  if (entries.length > IMPORT_MAX.entries) throw new ImportError('importTooBig');

  // Group by folder: { path: { "idle.png": entry } }
  const folders = {};
  entries.forEach(e => {
    const parts = e.name.split('/');
    const base = parts.pop().toLowerCase();
    if (!base || base[0] === '.' || parts.includes('__MACOSX')) return;
    const path = parts.join('/');
    if (!folders[path]) folders[path] = Object.create(null);
    folders[path][base] = e;
  });
  const find = (folder, slot) => {
    const ext = IMPORT_EXT.find(x => folder[`${slot}.${x}`]);
    return ext ? { ext, entry: folder[`${slot}.${ext}`] } : null;
  };
  // An avatar is a folder with an idle image; the ones with a settings.ini come first
  const avatars = Object.keys(folders).filter(p => find(folders[p], 'idle'))
    .sort((a, b) => !!folders[b]['settings.ini'] - !!folders[a]['settings.ini']);
  if (!avatars.length) throw new ImportError('importNoIdle');
  const path = avatars[0];
  const folder = folders[path];

  let ini = null;
  if (folder['settings.ini']) {
    ini = parseIni(await (await unpack(folder['settings.ini'], IMPORT_MAX.ini)).text());
  }

  const sprites = [];
  const skipped = [];
  let total = 0;
  for (const slot of SLOT_ORDER) {
    const found = find(folder, slot);
    if (!found) continue;
    const label = `${slot}.${found.ext}`;
    const blob = await unpack(found.entry, Math.min(IMPORT_MAX.file, IMPORT_MAX.total - total));
    total += blob.size;
    const info = sniffImage(new Uint8Array(await blob.arrayBuffer()));
    if (!info || info.w * info.h > IMPORT_MAX.pixels || !(await canDisplay(blob))) {
      if (slot === 'idle') {
        throw new ImportError(info && info.w * info.h > IMPORT_MAX.pixels ? 'importTooBig' : 'importNoIdle');
      }
      skipped.push(label);
      continue;
    }
    sprites.push({ name: slot, ext: found.ext, file: new File([blob], label, { type: `image/${info.kind}` }) });
  }

  // Avatar name: its folder, as in the plugin. A folder name in an old encoding is unreadable
  // (U+FFFD): settings.ini has it too.
  const dir = path.split('/').pop();
  const iniName = ini ? ini['general.name'] : '';
  const zipName = file.name.replace(/\.zip$/i, '').replace(/_FloodTuber$/i, '');
  const name = [dir.includes('\uFFFD') ? '' : dir, iniName, zipName]
    .map(n => cleanAvatarName(n || '')).find(Boolean) || 'My Avatar';
  return { name, ini, sprites, skipped, count: avatars.length };
}

/** Question before the current avatar is replaced. Resolves to true or false. */
const confirmDialog = document.getElementById('confirmDialog');
function askReplace(text) {
  document.getElementById('confirmText').textContent = text;
  confirmDialog.returnValue = '';
  confirmDialog.showModal();
  return new Promise(resolve => {
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'ok'), { once: true });
  });
}
document.getElementById('confirmOk').addEventListener('click', () => confirmDialog.close('ok'));
document.getElementById('confirmCancel').addEventListener('click', () => confirmDialog.close(''));

let importing = false;
/** Opens a ZIP: reads and checks everything first, then replaces the current avatar. */
async function importZip(file) {
  if (importing) return;
  importing = true;
  const button = document.getElementById('importZip');
  button.disabled = true;
  try {
    setStatus(translations[currentLang].importReading, 'busy');
    const pack = await readPackage(file);
    const t = translations[currentLang];
    if (SLOT_ORDER.some(n => files[n]) && !(await askReplace(fmt(t.importConfirm, { file: file.name })))) {
      setStatus('');
      return;
    }

    SLOT_ORDER.forEach(n => { if (files[n]) clearSlot(n); });
    avatarNameInput.value = pack.name;
    applyIni(pack.ini || {});
    // Anything 1.3.0 does not know means a 1.4.0 package. The image formats say nothing:
    // they are kept in both versions.
    const v14 = pack.sprites.some(s => EXTRA_SLOTS.includes(s.name)) ||
                (!!pack.ini && INI_14.some(k => pack.ini[k] !== undefined));
    targetSelect.value = v14 ? '1.4.0' : '1.3.0';
    extraToggle.checked = false; // checked again by the first D, E or F image
    applyTarget();
    for (const s of pack.sprites) await loadFile(s.name, s.file);
    selectSlot('idle');

    dirty = false; // everything on screen is in the ZIP
    const notes = [fmt(t.importDone, { name: pack.name, n: pack.sprites.length })];
    if (pack.skipped.length) notes.push(fmt(t.importSkipped, { files: pack.skipped.join(', ') }));
    if (pack.count > 1) notes.push(fmt(t.importSeveral, { count: pack.count }));
    if (!pack.ini) notes.push(t.importNoIni);
    setStatus(notes.join(' '), 'ok');
  } catch (err) {
    const key = err instanceof ImportError ? err.message : 'importBad';
    setStatus(fmt(translations[currentLang][key], { file: file.name }), 'bad');
  } finally {
    importing = false;
    button.disabled = false;
  }
}

const importFile = document.getElementById('importFile');
document.getElementById('importZip').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', () => {
  const file = importFile.files[0];
  importFile.value = ''; // so the same ZIP can be picked again
  if (file) importZip(file);
});

// ---------- Pattern simulation ----------
// Ported from flood_tuber_tick() / select_avatar_texture() (flood-tuber.cpp).
// No audio in the browser: speech is simulated with random bursts.
// Simulation state, mutated every animation frame by simTick().
// state: 'IDLE' (resting), 'TALKING' (mouth animation), 'ACTION' (action image shown).
// Timers are in seconds. `blinking` is independent of the main state.
const sim = {
  rafId: null,
  last: 0,
  state: 'IDLE',          // IDLE | TALKING | ACTION
  holdTimer: 0,           // time since last speech (release_delay)
  talkAnimTimer: 0,
  frameIdx: 0,            // index in TALK: 0 -> talk_a … 5 -> talk_f
  actionTimer: 0,
  nextAction: 0,
  blinkTimer: 0,
  blinking: false,
  nextBlink: 0,
  effectTimer: 0,
  speaking: false,
  speakTimer: 0
};

// Longest wait, in seconds of silence, before the first action of a simulation
const SIM_FIRST_ACTION = 2;

// Whole-second range, as in the plugin: min + a random draw in [0, (max - min))
function randomInterval(minS, maxS) {
  const range = Math.max(1, Math.trunc(maxS - minS));
  return minS + Math.floor(Math.random() * range);
}

/**
 * Reads the settings form and converts it to seconds / fractions for the simulation.
 * Called on every frame, so the simulation follows live changes to the form.
 */
function simParams() {
  const num = id => parseFloat(document.getElementById(id).value) || 0;
  return {
    releaseDelay: num('release_delay') / 1000,
    // 1.3.0 has neither setting: fixed speed, plain cycle
    talkInterval: is13() ? 0.1 : Math.max(0.01, num('talking_speed')),
    mouthMode: is13() ? 'Cycle' : document.getElementById('mouth_mode').value,
    mouthRange: Math.max(1, num('mouth_range')),
    blinkDuration: num('blink_duration') / 1000,
    blinkMin: num('blink_interval_min') / 1000,
    blinkMax: num('blink_interval_max') / 1000,
    actionDuration: num('action_duration') / 1000,
    actionMin: num('action_interval_min') / 1000,
    actionMax: num('action_interval_max') / 1000,
    motion: document.getElementById('motion_type').value,
    effectSpeed: num('motion_speed') / 100,
    effectStrength: num('motion_strength') / 100, // fraction of the displayed height
    mirror: document.getElementById('mirror').checked
  };
}

function hasLayer(name) {
  return !!images[name];
}

// The talk cycle runs from A to the last talk image defined (3 steps when none is loaded)
function talkFrameCount() {
  if (is13()) return 3; // 1.3.0 always cycles A, B, C
  let last = -1;
  TALK.forEach((n, i) => { if (hasLayer(n)) last = i; });
  return last < 0 ? 3 : last + 1;
}

// Equivalent of select_avatar_texture(): picks the layer to display
function pickLayer() {
  if (sim.state === 'ACTION' && hasLayer('action')) return 'action';

  if (sim.state === 'TALKING') {
    // A missing step shows the previous image
    let i = Math.min(sim.frameIdx, talkFrameCount() - 1);
    while (i > 0 && !hasLayer(TALK[i])) i--;
    const talk = TALK[i];
    const talkBlink = talk + '_blink';

    let pick = null;
    if (sim.blinking && hasLayer(talkBlink)) pick = talkBlink;
    else if (hasLayer(talk)) pick = talk;
    // Blink fallback when the "talking + blink" variant is missing
    if (sim.blinking && !hasLayer(talkBlink) && hasLayer('blink')) pick = 'blink';

    return pick || 'idle';
  }

  if (sim.blinking && hasLayer('blink')) return 'blink';
  return 'idle';
}

function simStateText() {
  const t = translations[currentLang];
  const label = { IDLE: t.simIdle, TALKING: t.simTalking, ACTION: t.simAction }[sim.state];
  return sim.blinking ? `${label} · ${t.simBlink}` : label;
}

// One simulation step (same order as flood_tuber_tick)
function simTick(dt, p) {
  // Simulated speech: alternating bursts / silences
  // A running action is left to finish before the next burst, so it can be seen in full.
  sim.speakTimer -= dt;
  if (sim.speakTimer <= 0 && sim.state !== 'ACTION') {
    sim.speaking = !sim.speaking;
    sim.speakTimer = sim.speaking ? 1.2 + Math.random() * 2.3 : 0.6 + Math.random() * 1.9;
  }

  // States: speaking / resting (with release_delay)
  if (sim.speaking) {
    sim.holdTimer = 0;
    sim.state = 'TALKING';
  } else if (sim.state === 'TALKING') {
    sim.holdTimer += dt;
    if (sim.holdTimer > p.releaseDelay) sim.state = 'IDLE';
  }

  // Mouth image cycle
  if (sim.state === 'TALKING') {
    sim.talkAnimTimer += dt;
    if (sim.talkAnimTimer > p.talkInterval) {
      const count = talkFrameCount();
      if (p.mouthMode === 'Volume') {
        // No audio here: a random level above the threshold stands in for the microphone.
        // The louder the level within mouth_range, the further the image in the cycle.
        const level = Math.random() * p.mouthRange;
        sim.frameIdx = Math.min(count - 1, Math.floor(level / p.mouthRange * count));
      } else {
        sim.frameIdx = (sim.frameIdx + 1) % count;
      }
      sim.talkAnimTimer = 0;
    }
  }

  // Actions (never while speaking)
  if (sim.state !== 'TALKING') {
    sim.actionTimer += dt;
    if (sim.state === 'ACTION') {
      if (sim.actionTimer >= p.actionDuration) {
        sim.state = 'IDLE';
        sim.actionTimer = 0;
        sim.nextAction = randomInterval(p.actionMin, p.actionMax);
      }
    } else if (sim.actionTimer >= sim.nextAction) {
      sim.state = 'ACTION';
      sim.actionTimer = 0;
    }
  }

  // Blinks (only if a blink image is loaded)
  if (hasLayer('blink')) {
    sim.blinkTimer += dt;
    if (!sim.blinking && sim.blinkTimer >= sim.nextBlink) {
      sim.blinking = true;
      sim.blinkTimer = 0;
    }
    if (sim.blinking && sim.blinkTimer >= p.blinkDuration) {
      sim.blinking = false;
      sim.blinkTimer = 0;
      sim.nextBlink = randomInterval(p.blinkMin, p.blinkMax);
    }
  } else {
    sim.blinking = false;
    sim.blinkTimer = 0;
  }

  // Movement effects while speaking
  let offX = 0;
  let offY = 0;
  if (sim.state === 'TALKING' && p.motion !== 'None') {
    sim.effectTimer += dt * p.effectSpeed;
    const t = sim.effectTimer;
    const amp = p.effectStrength;
    if (p.motion === 'Bounce') {
      offY = -Math.abs(Math.sin(t * 5)) * amp;
    } else if (p.motion === 'Shake') {
      offX = Math.sin(t * 25) * amp * 0.8;
      offY = Math.cos(t * 20) * amp * 0.8;
    } else if (p.motion === 'Oscillating') {
      offX = Math.sin(t * 3) * amp;
      offY = Math.sin(t * 6) * amp * 0.5;
    }
  } else {
    sim.effectTimer = 0;
  }

  // Display: one layer at a time, as in the plugin
  const layer = pickLayer();
  stack.querySelectorAll('img').forEach(img => {
    img.style.display = img.dataset.name === layer ? 'block' : 'none';
    img.style.opacity = 1;
  });
  const h = stack.offsetHeight;
  stack.style.transform = `translate(${offX * h}px, ${offY * h}px) scaleX(${p.mirror ? -1 : 1})`;

  updateViewState();
}

/**
 * Starts the simulation loop (requestAnimationFrame). Requires the idle image.
 * Resets the simulation state, then calls simTick() once per frame.
 */
function startSimulation() {
  if (!images.idle) return;
  const p = simParams();
  Object.assign(sim, {
    state: 'IDLE',
    holdTimer: 0,
    talkAnimTimer: 0,
    frameIdx: 0,
    actionTimer: 0,
    // Demo: the first action comes after about 2 s of silence, whatever the wait settings
    // (the plugin's default wait is 60 s or more). The next ones follow the settings.
    nextAction: Math.min(p.actionMin, SIM_FIRST_ACTION),
    blinkTimer: 0,
    blinking: false,
    nextBlink: p.blinkMin,
    effectTimer: 0,
    speaking: false,
    speakTimer: 0.5
  });

  simulating = true;
  viewState.setAttribute('aria-live', 'off'); // changes too often to be read out
  sim.last = performance.now();

  const loop = now => {
    const dt = Math.min(0.1, (now - sim.last) / 1000);
    sim.last = now;
    simTick(dt, simParams());
    sim.rafId = requestAnimationFrame(loop);
  };
  sim.rafId = requestAnimationFrame(loop);
}

/** Stops the loop. The caller then refreshes the preview with applyView(). */
function stopSimulation() {
  simulating = false;
  cancelAnimationFrame(sim.rafId);
  sim.rafId = null;

  stack.style.transform = '';
  viewState.setAttribute('aria-live', 'polite');
}

// ---------- Magic wand: background removal ----------
// Flood fill from the clicked point (or all areas of the same colour),
// per-channel tolerance on RGBA. Works on the original image for every adjustment.
// ---------- Magic wand editor (background removal) ----------
// Works on a copy of the image's pixels (wand.data). Two masks are kept:
//   wand.flood   pixels removed by the wand (flood fill or global colour match)
//   wand.manual  pixels erased with the eraser tools
// Their union (combinedMask) is rendered as transparency. A third mask, wand.restore, holds
// the pixels the difference eraser replaced with the model's pixels (wand.refData).
// A fourth one, wand.keep, holds the pixels given back by the restore brush: they are taken
// from the original image and win over the other masks.
// Move tool: wand.data is drawn from wand.base (never modified) with wand.place. When the tool is
// chosen, bakeEdits() turns the edits made so far into a new base.
// "Apply" writes the result back through loadFile(); "Restore original" uses originals[name],
// and the restore brush sources[name].
// Undo/redo store snapshots of the masks and the position (see pushHistory).
const wandDialog = document.getElementById('wandDialog');
const wandCanvas = document.getElementById('wandCanvas');
const wandCtx = wandCanvas.getContext('2d', { willReadFrequently: true });
const wandTol = document.getElementById('wandTol');
const wandTolOut = document.getElementById('wandTolOut');
const wandGlobal = document.getElementById('wandGlobal');
const wandInfo = document.getElementById('wandInfo');
const wandRestoreBtn = document.getElementById('wandRestore');
const wandSize = document.getElementById('wandSize');
const wandSizeOut = document.getElementById('wandSizeOut');
const wandGrow = document.getElementById('wandGrow');
const wandGrowOut = document.getElementById('wandGrowOut');
const wandUndoBtn = document.getElementById('wandUndo');
const wandRedoBtn = document.getElementById('wandRedo');
const wandZoomLabel = document.getElementById('wandZoomLabel');

// flood: area from the wand; manual: pixels erased with the eraser
// mask : union of both (computed in renderWand)
// restore: pixels given back the model's colour by the difference eraser
const wand = {
  name: null, data: null, w: 0, h: 0,
  flood: null, manual: null, restore: null, keep: null, mask: null, removed: 0,
  shared: new Set(), // masks also held by the history: copied before being changed (ownMask)
  base: null, origBase: null, origData: null, // see the comment above
  place: { x: 0, y: 0, s: 1 }, // offset in pixels, scale (1 = fitted to the canvas)
  refName: null, refData: null, diffCache: null, // model image for the difference eraser
  resized: false, // true when the image was scaled to the model's size
  seeds: [], // pixel indices of the clicked points (each click adds one)
  tool: 'flood', stroke: null, history: [], redo: [], zoom: 0 // zoom 0 = fit to window
};
const originals = {}; // name -> original File, for "Restore original"
// name -> canvas: the original pixels, at the size and position of the edited image
const sources = {};

const wandRef = document.getElementById('wandRef');

// Largest difference between two aspect ratios still treated as "the same shape": the image
// is then stretched to the exact size instead of getting a margin of a few pixels.
const SAME_SHAPE = 0.02;

/**
 * Pixels of `img` brought to a W x H canvas. The whole image is scaled to fit and centred;
 * when its shape differs from W x H, the leftover margins stay transparent.
 * An image that already is W x H is copied untouched.
 * @param {HTMLImageElement|HTMLCanvasElement} img
 * @param {{x: number, y: number, s: number}} [place]  offset and scale from that fitted position
 */
function fittedPixels(img, W, H, place) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const cx = c.getContext('2d', { willReadFrequently: true });
  drawFitted(cx, img, W, H, place);
  return cx.getImageData(0, 0, W, H);
}

function drawFitted(cx, img, W, H, place = { x: 0, y: 0, s: 1 }) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const sx = W / iw;
  const sy = H / ih;
  let dw = W, dh = H;
  if (Math.abs(sx / sy - 1) > SAME_SHAPE) {
    const s = Math.min(sx, sy);
    dw = iw * s;
    dh = ih * s;
  }
  dw *= place.s;
  dh *= place.s;
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(img, (W - dw) / 2 + place.x, (H - dh) / 2 + place.y, dw, dh);
}

function toCanvas(pixels) {
  const c = document.createElement('canvas');
  c.width = pixels.width;
  c.height = pixels.height;
  c.getContext('2d').putImageData(pixels, 0, 0);
  return c;
}

/**
 * (Re)loads the editor's pixels for wand.name against the model `refName`, and clears
 * every edit. The model sets the working size: the edited image is scaled to the model's
 * size (see fittedPixels), so both line up and the saved image has the model's size.
 * Without a model, the image keeps its own size.
 * @param {string|null} refName  slot base name of the model, or null for none
 */
function loadWandPixels(refName) {
  const img = images[wand.name].img;
  const ref = refName && images[refName] ? images[refName].img : null;
  const w = (ref || img).naturalWidth;
  const h = (ref || img).naturalHeight;
  Object.assign(wand, {
    data: fittedPixels(img, w, h), w, h,
    base: img,
    origBase: sources[wand.name] || img,
    origData: null,
    place: { x: 0, y: 0, s: 1 },
    refName: ref ? refName : null,
    refData: ref ? fittedPixels(ref, w, h).data : null,
    refCanvas: null,
    diffCache: null,
    resized: w !== img.naturalWidth || h !== img.naturalHeight,
    flood: null, manual: null, restore: null, keep: null, mask: null, removed: 0, seeds: [],
    shared: new Set(),
    zoneIndex: null, // one map, pixel -> zone id (1-based). Null means "rebuild on the next hit test"
    history: [], redo: [], stroke: null
  });
  wandCanvas.width = w;
  wandCanvas.height = h;
  updateMoveFields();
}

/**
 * Opens the editor for slot `name` with a fresh copy of its pixels.
 * Not available for a GIF or an animated file (see canEdit).
 * The model of the difference eraser is idle by default, or the first other image loaded.
 * @param {string} name  slot base name
 */
function openWand(name) {
  if (!images[name] || !canEdit(name)) return;
  wand.name = name;
  placing = false;
  wand.drag = null;

  const choices = SLOT_ORDER.filter(n => n !== name && images[n]);
  wandRef.innerHTML = '';
  choices.forEach(n => {
    const opt = document.createElement('option');
    opt.value = n;
    opt.textContent = outName(n);
    wandRef.appendChild(opt);
  });
  document.querySelector('.tool[data-tool="diff"]').disabled = choices.length === 0;

  loadWandPixels(wandRef.value || null);
  wandGlobal.checked = false;
  wandTol.value = 20;
  wandTolOut.textContent = wandTol.value;
  wandRestoreBtn.disabled = !originals[name];
  updateUndoButtons();
  wandSize.value = 20;
  wandSizeOut.textContent = wandSize.value;
  setGrow(0);
  setTool('flood');
  renderWand();
  wandDialog.showModal();
  wand.zoom = 0;
  applyZoom();
}

function matches(d, i, si, thr) {
  const q = i * 4, s = si * 4;
  return Math.abs(d[q] - d[s]) <= thr &&
         Math.abs(d[q + 1] - d[s + 1]) <= thr &&
         Math.abs(d[q + 2] - d[s + 2]) <= thr &&
         Math.abs(d[q + 3] - d[s + 3]) <= thr;
}

/**
 * Computes the wand selection.
 * - global = false: 4-neighbour flood fill from pixel index `seed`.
 * - global = true : every pixel whose colour is close to the seed colour.
 * "Close" means each RGBA channel differs by at most tol * 2.55 (tol is 0-100).
 * @returns {{mask: Uint8Array, removed: number}}
 */
function computeMask(seed, tol, global) {
  const { w, h } = wand;
  const d = wand.data.data;
  const thr = tol * 2.55; // tolerance 0-100 -> per-channel difference 0-255
  const mask = new Uint8Array(w * h);
  let removed = 0;

  if (global) {
    for (let i = 0; i < w * h; i++) {
      if (matches(d, i, seed, thr)) { mask[i] = 1; removed++; }
    }
    return { mask, removed };
  }

  // 4-neighbour flood fill from the clicked point
  const stack = new Int32Array(w * h);
  let top = 0;
  const tryPush = q => {
    if (!mask[q] && matches(d, q, seed, thr)) {
      mask[q] = 1;
      stack[top++] = q;
      removed++;
    }
  };
  mask[seed] = 1;
  stack[top++] = seed;
  removed = 1;
  while (top > 0) {
    const p = stack[--top];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) tryPush(p - 1);
    if (x < w - 1) tryPush(p + 1);
    if (y > 0) tryPush(p - w);
    if (y < h - 1) tryPush(p + w);
  }
  return { mask, removed };
}

// Union of the wand area and the eraser strokes
function combinedMask() {
  const { w, h, flood, manual } = wand;
  if (!flood && !manual) return null;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    m[i] = (flood && flood[i]) || (manual && manual[i]) ? 1 : 0;
  }
  return m;
}

/**
 * Pixels of the edited image that differ from the model, at the current tolerance
 * (each RGBA channel may differ by tolerance x 2.55). Cached until the tolerance changes.
 * `wide` is the same mask grown by DIFF_GROW: the brush copies that, so a shifted
 * edge is replaced as a whole instead of leaving a wavy second contour.
 * @returns {Uint8Array|null} null when there is no model
 */
const DIFF_GROW = 4;

function diffMask() {
  if (!wand.refData) return null;
  const tol = Number(wandTol.value);
  if (wand.diffCache && wand.diffCache.tol === tol) return wand.diffCache.mask;
  const d = wand.data.data;
  const r = wand.refData;
  const thr = tol * 2.55;
  const mask = new Uint8Array(wand.w * wand.h);
  for (let i = 0, q = 0; i < mask.length; i++, q += 4) {
    const da = d[q + 3], ra = r[q + 3];
    if (da < 8 && ra < 8) continue; // empty on both sides
    if (Math.abs(da - ra) > thr ||
        (da >= 8 && ra >= 8 && (Math.abs(d[q] - r[q]) > thr ||
                                Math.abs(d[q + 1] - r[q + 1]) > thr ||
                                Math.abs(d[q + 2] - r[q + 2]) > thr))) {
      mask[i] = 1;
    }
  }
  wand.diffCache = { tol, mask, wide: dilateMask(mask, DIFF_GROW) };
  return mask;
}

// Edge softening: colour distance (RGB) over which a pixel next to the removed area
// goes from fully transparent (background colour) to fully opaque (foreground).
// Lower = sharper, higher = softer. 215 is about half the distance between white and black.
const EDGE_RANGE = 215;
// How many pixels around the removed area are checked for edge softening.
const EDGE_RADIUS = 2;

/**
 * Grows a mask by `steps` pixels (4-neighbour dilation).
 * Used by the "Expand background" slider. Returns a new mask; the input is unchanged.
 * @param {Uint8Array} mask
 * @param {number} steps
 * @returns {Uint8Array}
 */
function dilateMask(mask, steps) {
  const { w, h } = wand;
  let cur = mask;
  for (let s = 0; s < steps; s++) {
    const next = cur.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (cur[i]) continue;
        if ((x > 0 && cur[i - 1]) || (x < w - 1 && cur[i + 1]) ||
            (y > 0 && cur[i - w]) || (y < h - 1 && cur[i + w])) {
          next[i] = 1;
        }
      }
    }
    cur = next;
  }
  return cur;
}

/**
 * The mask that is actually removed: the wand/eraser union, grown by the
 * "Expand background" slider. Returns null when nothing is selected.
 */
function finalMask() {
  const m = combinedMask();
  if (!m || wand.grow === 0) return m;
  return dilateMask(m, wand.grow);
}

/**
 * Builds the output pixels for a removal mask (used by the preview and by Apply).
 * - Pixels inside the mask become fully transparent.
 * - Pixels within EDGE_RADIUS of the mask become partly transparent, depending on how
 *   close their colour is to the background colour. This removes the light
 *   anti-aliased halo around outlines while keeping the dark outline itself.
 * The background colour is the mean colour of the removed pixels.
 * - Pixels touched by the difference eraser (wand.restore) take the model's pixel.
 *   wand.restore is 0..255: 255 is a full copy, a lower value blends across the brush edge.
 * - Pixels touched by the restore brush (wand.keep, 0..255 too) take the original's pixel.
 * @param {Uint8Array|null} mask
 * @returns {ImageData}
 */
function buildOutput(mask) {
  const out = buildMasked(mask);
  if (wand.restore && wand.refData) blendPixels(out.data, wand.refData, wand.restore);
  if (wand.keep) blendPixels(out.data, originalPixels(), wand.keep);
  return out;
}

// Replaces the pixels of `o` by those of `r` where `weight` is set (255 = full copy)
function blendPixels(o, r, weight) {
  for (let i = 0, q = 0; i < weight.length; i++, q += 4) {
    const t = weight[i];
    if (!t) continue;
    if (t >= 255) {
      o[q] = r[q]; o[q + 1] = r[q + 1]; o[q + 2] = r[q + 2]; o[q + 3] = r[q + 3];
      continue;
    }
    const k = 255 - t;
    o[q] = (r[q] * t + o[q] * k + 127) / 255 | 0;
    o[q + 1] = (r[q + 1] * t + o[q + 1] * k + 127) / 255 | 0;
    o[q + 2] = (r[q + 2] * t + o[q + 2] * k + 127) / 255 | 0;
    o[q + 3] = (r[q + 3] * t + o[q + 3] * k + 127) / 255 | 0;
  }
}

// The original image at the current size and position (what the restore brush gives back)
function originalPixels() {
  if (!wand.origData) {
    wand.origData = wand.origBase === wand.base
      ? wand.data.data
      : fittedPixels(wand.origBase, wand.w, wand.h, wand.place).data;
  }
  return wand.origData;
}

// Transparency part of buildOutput(): removed pixels and softened edges
function buildMasked(mask) {
  const { w, h } = wand;
  const src = wand.data.data;
  const out = new ImageData(new Uint8ClampedArray(src), w, h);
  const o = out.data;
  if (!mask) return out;

  let r = 0, g = 0, b = 0, count = 0;
  for (let i = 0; i < w * h; i++) {
    if (mask[i]) {
      r += src[i * 4]; g += src[i * 4 + 1]; b += src[i * 4 + 2];
      count++;
    }
  }
  if (count === 0) return out;
  r /= count; g /= count; b /= count;

  const near = dilateMask(mask, EDGE_RADIUS);
  for (let i = 0; i < w * h; i++) {
    if (mask[i]) { o[i * 4 + 3] = 0; continue; }
    if (!near[i]) continue;
    const dr = src[i * 4] - r;
    const dg = src[i * 4 + 1] - g;
    const db = src[i * 4 + 2] - b;
    const d = Math.sqrt(dr * dr + dg * dg + db * db);
    const f = Math.min(1, d / EDGE_RANGE);
    o[i * 4 + 3] = Math.round(src[i * 4 + 3] * f);
  }
  return out;
}

/**
 * Draws the editor canvas: the output from buildOutput() for the final mask,
 * then updates the "N px removed" info line.
 */
function renderWand() {
  const { w, h } = wand;
  const m = finalMask();
  const out = buildOutput(m);
  let removed = 0;
  if (m) {
    for (let i = 0; i < w * h; i++) {
      if (m[i] && !(wand.keep && wand.keep[i] > 127)) removed++;
    }
  }
  wand.mask = m;
  wand.removed = removed;

  // Difference eraser: the pixels that still differ from the model are tinted on screen
  // only. The saved image comes from buildOutput(), never from the canvas.
  const diff = wand.tool === 'diff' ? diffMask() : null;
  let left = 0;
  let shown = out;
  if (diff) {
    shown = new ImageData(new Uint8ClampedArray(out.data), w, h);
    const sd = shown.data;
    for (let i = 0, q = 0; i < diff.length; i++, q += 4) {
      if (!diff[i] || (wand.restore && wand.restore[i])) continue;
      if (sd[q + 3] < 8 && wand.refData[q + 3] < 8) continue; // removed here, empty in the model
      left++;
      sd[q] = DIFF_COLOR[0] * 0.6 + sd[q] * 0.4;
      sd[q + 1] = DIFF_COLOR[1] * 0.6 + sd[q + 1] * 0.4;
      sd[q + 2] = DIFF_COLOR[2] * 0.6 + sd[q + 2] * 0.4;
      sd[q + 3] = Math.max(sd[q + 3], 170);
    }
  }
  // Restore brush: what was removed is shown faintly, on screen only
  if (wand.tool === 'recover') {
    const orig = originalPixels();
    shown = new ImageData(new Uint8ClampedArray(out.data), w, h);
    const sd = shown.data;
    for (let q = 0; q < sd.length; q += 4) {
      if (sd[q + 3] >= 70 || orig[q + 3] < 70) continue;
      sd[q] = orig[q];
      sd[q + 1] = orig[q + 1];
      sd[q + 2] = orig[q + 2];
      sd[q + 3] = 70;
    }
  }
  if (wand.tool === 'move') drawOverModel(cx => cx.drawImage(toCanvas(out), 0, 0));
  else wandCtx.putImageData(shown, 0, 0);

  const t = translations[currentLang];
  const parts = [];
  if (removed > 0) parts.push(t.wandInfo.replace('{n}', removed));
  if (wand.seeds.length > 1) parts.push(t.wandZones.replace('{n}', wand.seeds.length));
  if (diff) parts.push(fmt(t.diffLeft, { n: left, ref: outName(wand.refName) }));
  wandInfo.textContent = parts.join(' · ');
}

/**
 * One map of which zone owns each pixel (later zones win on overlaps).
 * Two bytes per pixel, however many zones there are, instead of a full mask per zone.
 * @returns {Uint16Array} 0 = outside, otherwise the zone number starting at 1
 */
function buildZoneIndex() {
  const index = new Uint16Array(wand.w * wand.h);
  const tol = Number(wandTol.value);
  const global = wandGlobal.checked;
  let id = 1;
  for (const seed of wand.seeds) {
    const { mask } = computeMask(seed, tol, global);
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) index[i] = id;
    }
    id++;
  }
  return index;
}

/** Rebuilds the removed area from every seed, and the zone map that goes with it. */
function refreshWandMask() {
  if (!wand.seeds.length) {
    wand.flood = null;
    wand.zoneIndex = null;
    renderWand();
    return;
  }
  const index = buildZoneIndex();
  const union = new Uint8Array(index.length);
  for (let i = 0; i < index.length; i++) {
    if (index[i]) union[i] = 1;
  }
  wand.zoneIndex = index;
  wand.flood = union;
  renderWand();
}

// Adds the newest seed onto the map already on screen. One flood, not one per zone.
function appendZone(seed) {
  ownMask('flood');
  const { mask } = computeMask(seed, Number(wandTol.value), wandGlobal.checked);
  const id = wand.seeds.length;
  const index = wand.zoneIndex;
  const union = wand.flood;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    union[i] = 1;
    index[i] = id;
  }
  renderWand();
}

// Undo restores the union, not the map. The next hit test builds the map once.
function ensureZoneIndex() {
  if (wand.zoneIndex) return;
  if (!wand.seeds.length) return;
  wand.zoneIndex = buildZoneIndex();
}

// The history shares the masks instead of copying them all: only the mask about to change is
// copied, by ownMask(). On a large image this saves tens of MB per step.
const MASKS = ['flood', 'manual', 'restore', 'keep'];

function snapshotWand() {
  MASKS.forEach(k => wand.shared.add(k));
  return {
    flood: wand.flood, manual: wand.manual, restore: wand.restore, keep: wand.keep,
    seeds: wand.seeds.slice(),
    base: wand.base, origBase: wand.origBase, place: { ...wand.place }, grow: wand.grow
  };
}

/** To call before writing into wand[key]. */
function ownMask(key) {
  if (wand.shared.delete(key) && wand[key]) wand[key] = wand[key].slice();
}

function restoreWand(s) {
  const moved = s.base !== wand.base || ['x', 'y', 's'].some(k => s.place[k] !== wand.place[k]);
  if (s.base !== wand.base) setGrow(s.grow); // bakeEdits() had reset it
  MASKS.forEach(k => {
    wand[k] = s[k];
    wand.shared.add(k); // may still be in the history
  });
  wand.seeds = s.seeds.slice();
  wand.base = s.base;
  wand.origBase = s.origBase;
  wand.place = { ...s.place };
  wand.zoneIndex = null;
  if (wand.tool === 'move' && MASKS.some(k => wand[k])) {
    applyPlace(); // the pixels must be those of this step before they are baked
    bakeEdits();
    applyPlace();
  } else if (moved) applyPlace();
  else renderWand();
  updateUndoButtons();
}

function setGrow(value) {
  wand.grow = value;
  wandGrow.value = value;
  wandGrowOut.textContent = String(value);
}

// ---------- Move tool ----------
const moveX = document.getElementById('moveX');
const moveY = document.getElementById('moveY');
const moveScale = document.getElementById('moveScale');
const moveScaleOut = document.getElementById('moveScaleOut');
let placing = false; // a drag or a field change is in progress

function updateMoveFields() {
  const { x, y, s } = wand.place;
  if (document.activeElement !== moveX) moveX.value = x;
  if (document.activeElement !== moveY) moveY.value = y;
  moveScale.value = s * 100;
  moveScaleOut.textContent = `${Math.round(s * 1000) / 10} %`;
}

// Turns the edits made so far into a new base image, so they move with it. Called whenever the
// move tool becomes active or restores a step: this tool never has pending edits.
function bakeEdits() {
  if (!MASKS.some(k => wand[k])) return;
  const orig = toCanvas(new ImageData(new Uint8ClampedArray(originalPixels()), wand.w, wand.h));
  wand.base = toCanvas(buildOutput(finalMask()));
  wand.origBase = orig;
  wand.place = { x: 0, y: 0, s: 1 };
  MASKS.forEach(k => { wand[k] = null; });
  wand.seeds = [];
  wand.zoneIndex = null;
  setGrow(0);
}

// Model behind, image in front, slightly transparent. Screen only.
function drawOverModel(draw) {
  wandCtx.clearRect(0, 0, wand.w, wand.h);
  if (wand.refData) {
    if (!wand.refCanvas) wand.refCanvas = toCanvas(new ImageData(new Uint8ClampedArray(wand.refData), wand.w, wand.h));
    wandCtx.globalAlpha = 0.5;
    wandCtx.drawImage(wand.refCanvas, 0, 0);
    wandCtx.globalAlpha = 0.65;
  }
  draw(wandCtx);
  wandCtx.globalAlpha = 1;
}

/**
 * Changes the position or the scale. While `placing`, only the screen is redrawn; the pixels
 * are computed once, by endPlace().
 */
function movePlace(change) {
  if (!placing) {
    placing = true;
    pushHistory();
  }
  Object.assign(wand.place, change);
  updateMoveFields();
  drawOverModel(cx => drawFitted(cx, wand.base, wand.w, wand.h, wand.place));
}

function endPlace() {
  if (!placing) return;
  placing = false;
  applyPlace();
}

// Recomputes the working pixels from the base image and the position
function applyPlace() {
  wand.data = fittedPixels(wand.base, wand.w, wand.h, wand.place);
  wand.origData = null;
  wand.diffCache = null;
  updateMoveFields();
  renderWand();
}

[[moveX, 'x'], [moveY, 'y']].forEach(([field, key]) => {
  field.addEventListener('input', () => {
    const v = Math.round(parseFloat(field.value));
    if (Number.isFinite(v)) movePlace({ [key]: Math.max(-wand.w * 2, Math.min(wand.w * 2, v)) });
  });
  field.addEventListener('change', () => {
    endPlace();
    field.value = wand.place[key];
  });
});
moveScale.addEventListener('input', () => movePlace({ s: Number(moveScale.value) / 100 }));
moveScale.addEventListener('change', endPlace);
document.getElementById('moveReset').addEventListener('click', () => {
  if (!wand.place.x && !wand.place.y && wand.place.s === 1) return;
  movePlace({ x: 0, y: 0, s: 1 });
  endPlace();
});

function updateUndoButtons() {
  wandUndoBtn.disabled = wand.history.length === 0;
  wandRedoBtn.disabled = wand.redo.length === 0;
}

// Saves the state before an undoable action; any new action clears redo
function pushHistory() {
  wand.history.push(snapshotWand());
  if (wand.history.length > 20) wand.history.shift();
  wand.redo = [];
  updateUndoButtons();
}

function undoWand() {
  endPlace();
  if (!wand.history.length) return;
  wand.redo.push(snapshotWand());
  restoreWand(wand.history.pop());
}

function redoWand() {
  endPlace();
  if (!wand.redo.length) return;
  wand.history.push(snapshotWand());
  restoreWand(wand.redo.pop());
}

// Help line and controls of each tool (data-tools in index.html lists the tools of a control)
const TOOL_HINTS = {
  flood: 'wandHint', eraser: 'hintEraser', magic: 'hintMagic',
  diff: 'hintDiff', move: 'hintMove', recover: 'hintRecover'
};

function setTool(tool) {
  endPlace();
  if (tool === 'move' && wand.tool !== 'move' && MASKS.some(k => wand[k])) {
    pushHistory();
    bakeEdits();
    wand.tool = tool;
    applyPlace();
  }
  wand.tool = tool;
  document.getElementById('wandHint').textContent = translations[currentLang][TOOL_HINTS[tool]];
  document.querySelectorAll('#wandDialog [data-tools]').forEach(el => {
    el.hidden = !el.dataset.tools.split(' ').includes(tool);
  });
  wandRef.closest('label').hidden = !['diff', 'move'].includes(tool) || !wandRef.options.length;
  wandCanvas.style.cursor = tool === 'move' ? 'move' : '';
  document.querySelectorAll('.tool').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  });
  if (wand.data) renderWand(); // the difference tint depends on the tool
}

// Changing the model reloads the pixels: the working size and the differences depend on it
wandRef.addEventListener('change', () => {
  loadWandPixels(wandRef.value || null);
  updateUndoButtons();
  renderWand();
  applyZoom();
});

function canvasPoint(e) {
  const rect = wandCanvas.getBoundingClientRect();
  return {
    x: Math.floor((e.clientX - rect.left) * wand.w / rect.width),
    y: Math.floor((e.clientY - rect.top) * wand.h / rect.height)
  };
}

// Erases a disc of pixels; in "magic eraser" mode, only the start point's colour.
// In "difference eraser" mode, nothing is erased. Pixels of the disc that differ from
// the model, plus DIFF_GROW pixels around them, take the model's pixel. The last
// pixels of the disc are blended so the brush edge itself does not draw a ring.
// In "restore brush" mode, the pixels of the disc take the original's pixel. The last tool
// used on a pixel wins: erasing it again cancels the restore brush there.
const DIFF_FEATHER = 2;

function paintAt(x, y) {
  const { w, h } = wand;
  const r = Number(wandSize.value);
  const r2 = r * r;
  const d = wand.data.data;
  const thr = Number(wandTol.value) * 2.55;
  const diff = wand.tool === 'diff' ? diffMask() : null;
  if (wand.tool === 'diff') {
    if (!diff) return;
    if (!wand.restore) wand.restore = new Uint8Array(w * h);
  } else if (wand.tool === 'recover') {
    if (!wand.keep) wand.keep = new Uint8Array(w * h);
  } else if (!wand.manual) {
    wand.manual = new Uint8Array(w * h);
  }
  ownMask(wand.tool === 'diff' ? 'restore' : 'manual');
  ownMask('keep');
  const keep = wand.keep;
  const recover = wand.tool === 'recover';
  const wide = diff && wand.diffCache ? wand.diffCache.wide : null;
  const magic = wand.tool === 'magic';
  const seed = wand.stroke ? wand.stroke.seed : 0;
  const feather = Math.min(DIFF_FEATHER, r);

  for (let dy = -r; dy <= r; dy++) {
    const py = y + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = -r; dx <= r; dx++) {
      const dist2 = dx * dx + dy * dy;
      if (dist2 > r2) continue;
      const px = x + dx;
      if (px < 0 || px >= w) continue;
      const i = py * w + px;
      if (wide || recover) {
        if (wide && !wide[i]) continue;
        let wgt = 255;
        if (feather > 0) {
          const dist = Math.sqrt(dist2);
          if (dist > r - feather) wgt = Math.max(1, (255 * (r - dist) / feather + 0.5) | 0);
        }
        if (recover) {
          if (wgt > keep[i]) keep[i] = wgt;
          continue;
        }
        if (wgt > wand.restore[i]) wand.restore[i] = wgt;
        if (keep) keep[i] = 0;
        continue;
      }
      if (magic && !matches(d, i, seed, thr)) continue;
      wand.manual[i] = 1;
      if (keep) keep[i] = 0;
    }
  }
}

// Paints from the last point of the stroke to (x, y). A fast move sends points that are far
// apart: the brush is stamped every quarter of its radius so the line has no holes.
function paintTo(x, y) {
  const { x: x0, y: y0 } = wand.stroke;
  const step = Math.max(1, Number(wandSize.value) / 4);
  const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / step));
  for (let i = 1; i <= n; i++) {
    paintAt(Math.round(x0 + (x - x0) * i / n), Math.round(y0 + (y - y0) * i / n));
  }
  wand.stroke.x = x;
  wand.stroke.y = y;
}

let wandRenderQueued = false;
function scheduleWandRender() {
  if (wandRenderQueued) return;
  wandRenderQueued = true;
  requestAnimationFrame(() => {
    wandRenderQueued = false;
    renderWand();
  });
}

// Scale actually displayed (1 = real image size)
function displayScale() {
  if (wand.zoom) return wand.zoom;
  const w = wandCanvas.getBoundingClientRect().width;
  return w && wand.w ? w / wand.w : 1;
}

/**
 * Applies wand.zoom to the canvas size. wand.zoom = 0 means "fit to the window".
 */
function applyZoom() {
  const z = wand.zoom;
  wandCanvas.classList.toggle('zoomed', !!z);
  if (z) {
    wandCanvas.style.width = Math.round(wand.w * z) + 'px';
    wandCanvas.style.height = Math.round(wand.h * z) + 'px';
  } else {
    wandCanvas.style.width = '';
    wandCanvas.style.height = '';
  }
  wandZoomLabel.textContent = Math.round(displayScale() * 100) + ' %';
}

function zoomBy(factor) {
  wand.zoom = Math.min(16, Math.max(0.1, displayScale() * factor));
  applyZoom();
}

document.getElementById('wandZoomMinus').addEventListener('click', () => zoomBy(1 / 1.25));
document.getElementById('wandZoomPlus').addEventListener('click', () => zoomBy(1.25));
document.getElementById('wandZoomFit').addEventListener('click', () => {
  wand.zoom = 0;
  applyZoom();
});

wandSize.addEventListener('input', () => {
  wandSizeOut.textContent = wandSize.value;
});

// "Expand background": grows the removed area by N pixels to eat the remaining halo.
wandGrow.addEventListener('input', () => {
  wandGrowOut.textContent = wandGrow.value;
  wand.grow = Number(wandGrow.value);
  renderWand();
});

document.querySelectorAll('.tool').forEach(b => {
  b.addEventListener('click', () => {
    // A second click on Wand clears every zone. One zone is removed by clicking it
    // again (or right-clicking it). Switching to another tool and back keeps the zones.
    if (b.dataset.tool === 'flood' && wand.tool === 'flood') {
      if (wand.seeds.length) {
        pushHistory();
        wand.seeds = [];
        refreshWandMask();
      }
      return;
    }
    setTool(b.dataset.tool);
  });
});

// ---------- Brush preview (Eraser / Magic eraser / Difference eraser) ----------
// A translucent circle follows the pointer and shows the area the brush will clear,
// at the current Size (in image pixels, scaled to the zoom level on screen).
const brushCursor = document.createElement('div');
brushCursor.className = 'brush-cursor';
brushCursor.hidden = true;
wandCanvas.parentElement.appendChild(brushCursor);
let brushPointer = null; // last pointer position over the canvas (client coordinates)

/** Shows, moves or hides the brush circle depending on the tool and pointer position. */
function updateBrushCursor() {
  const isBrush = wand.tool === 'eraser' || wand.tool === 'magic' ||
                  wand.tool === 'diff' || wand.tool === 'recover';
  if (!isBrush || !brushPointer || !wand.data) {
    brushCursor.hidden = true;
    return;
  }
  // Tied to the editor's wrapper, not to the canvas edge: the circle stays visible over the
  // padding and while a stroke continues past the canvas (the pointer is captured then).
  const wrap = wandCanvas.parentElement;
  const wr = wrap.getBoundingClientRect();
  const inside = brushPointer.x >= wr.left && brushPointer.x <= wr.right &&
                 brushPointer.y >= wr.top && brushPointer.y <= wr.bottom;
  if (!inside) {
    brushCursor.hidden = true;
    return;
  }
  // Position relative to the scrollable wrapper, so it stays under the pointer when scrolled
  const diameter = 2 * Number(wandSize.value) * displayScale();
  brushCursor.style.width = diameter + 'px';
  brushCursor.style.height = diameter + 'px';
  brushCursor.style.left = (brushPointer.x - wr.left + wrap.scrollLeft) + 'px';
  brushCursor.style.top = (brushPointer.y - wr.top + wrap.scrollTop) + 'px';
  brushCursor.classList.toggle('is-magic', wand.tool === 'magic');
  brushCursor.classList.toggle('is-recover', wand.tool === 'recover');
  brushCursor.hidden = false;
}

// Listening on the wrapper: moves over the canvas bubble up here, and so do moves made
// while a stroke has captured the pointer.
const brushWrap = wandCanvas.parentElement;
brushWrap.addEventListener('pointermove', e => {
  brushPointer = { x: e.clientX, y: e.clientY };
  updateBrushCursor();
});
brushWrap.addEventListener('pointerleave', () => {
  brushPointer = null;
  brushCursor.hidden = true;
});
wandSize.addEventListener('input', updateBrushCursor);
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', updateBrushCursor));

document.getElementById('wandUndo').addEventListener('click', undoWand);
document.getElementById('wandRedo').addEventListener('click', redoWand);

// Editor shortcuts (only while the editor is open)
document.addEventListener('keydown', e => {
  if (!wandDialog.open) return;
  const inField = e.target.closest && e.target.closest('input, textarea, select');
  // Delete / Backspace removes the last zone. Right-click is not available from the keyboard.
  if (!inField && !e.ctrlKey && !e.metaKey && !e.altKey &&
      (e.key === 'Delete' || e.key === 'Backspace') && wand.tool === 'flood' && wand.seeds.length) {
    e.preventDefault();
    dropZone(wand.seeds.length - 1);
    return;
  }
  // Arrow keys move the image
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (step && wand.tool === 'move' && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    movePlace({ x: wand.place.x + step[0] * n, y: wand.place.y + step[1] * n });
    return;
  }
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undoWand(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redoWand(); }
  else if (k === '+' || k === '=') { e.preventDefault(); zoomBy(1.25); }
  else if (k === '-') { e.preventDefault(); zoomBy(1 / 1.25); }
  else if (k === '0') { e.preventDefault(); wand.zoom = 0; applyZoom(); }
});

// One undo step per press, however long the key is held
document.addEventListener('keyup', e => {
  if (e.key.startsWith('Arrow') && wandDialog.open && document.activeElement !== moveScale) endPlace();
});

// Ctrl + wheel: zoom the editor (not the page)
wandDialog.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
}, { passive: false });

// Work-loss protection: warn if the page is left while images or settings
// have not been downloaded in a ZIP
let dirty = false;

document.addEventListener('change', e => {
  if (!e.target.closest('#wandDialog')) dirty = true;
});

window.addEventListener('beforeunload', e => {
  if (!dirty) return;
  e.preventDefault();
  e.returnValue = '';
});

// Index of the zone that covers this pixel, or -1. The clicked seed wins if the pointer
// is on it. Otherwise the newest zone covering the pixel wins.
function zoneIndexAt(pixel) {
  if (wand.keep && wand.keep[pixel]) return -1; // given back by the restore brush
  const exact = wand.seeds.indexOf(pixel);
  if (exact !== -1) return exact;
  if (!wand.flood || !wand.flood[pixel]) return -1;
  ensureZoneIndex();
  const id = wand.zoneIndex[pixel];
  return id ? id - 1 : -1;
}

function dropZone(index) {
  pushHistory();
  wand.seeds.splice(index, 1);
  refreshWandMask();
}

wandCanvas.addEventListener('pointerdown', e => {
  if (!wand.data || e.button !== 0) return;
  const p = canvasPoint(e);
  if (wand.tool === 'flood') {
    if (p.x < 0 || p.y < 0 || p.x >= wand.w || p.y >= wand.h) return;
    const seed = p.y * wand.w + p.x;
    // Shift forces a new zone, so a click inside an existing one can still add.
    if (!e.shiftKey) {
      const zone = zoneIndexAt(seed);
      if (zone >= 0) {
        dropZone(zone);
        return;
      }
    } else if (wand.seeds.includes(seed)) {
      return;
    }
    pushHistory();
    wand.seeds.push(seed);
    if (wand.keep && wand.keep[seed]) { // restored pixels: the wand removes them again
      ownMask('keep');
      const { mask } = computeMask(seed, Number(wandTol.value), wandGlobal.checked);
      for (let i = 0; i < mask.length; i++) if (mask[i]) wand.keep[i] = 0;
    }
    // Stacking only paints the new zone. A full rebuild happens when the map is missing
    // (first zone, or just after undo) and when a zone is removed.
    if (wand.zoneIndex && wand.flood && wand.zoneIndex.length === wand.w * wand.h) appendZone(seed);
    else refreshWandMask();
    return;
  }
  if (wand.tool === 'move') {
    wand.drag = { px: p.x, py: p.y, x: wand.place.x, y: wand.place.y };
    wandCanvas.setPointerCapture(e.pointerId);
    return;
  }
  // Eraser: a brush stroke starts here
  pushHistory();
  wand.stroke = {
    seed: Math.min(wand.h - 1, Math.max(0, p.y)) * wand.w + Math.min(wand.w - 1, Math.max(0, p.x)),
    x: p.x, y: p.y // last painted point, see paintTo
  };
  wandCanvas.setPointerCapture(e.pointerId);
  paintAt(p.x, p.y);
  renderWand();
});

wandCanvas.addEventListener('pointermove', e => {
  if (wand.drag) {
    const p = canvasPoint(e);
    const dx = p.x - wand.drag.px;
    const dy = p.y - wand.drag.py;
    if (!placing && !dx && !dy) return;
    movePlace({ x: wand.drag.x + dx, y: wand.drag.y + dy });
    return;
  }
  if (!wand.stroke) return;
  const p = canvasPoint(e);
  paintTo(p.x, p.y);
  scheduleWandRender();
});

function endStroke() {
  if (wand.drag) {
    wand.drag = null;
    endPlace();
    return;
  }
  if (!wand.stroke) return;
  wand.stroke = null;
  renderWand();
}
wandCanvas.addEventListener('pointerup', endStroke);
wandCanvas.addEventListener('pointercancel', endStroke);

// Right-click removes only the zone under the pointer. It does not add one.
wandCanvas.addEventListener('contextmenu', e => {
  if (!wandDialog.open || !wand.data || wand.tool !== 'flood') return;
  e.preventDefault();
  const p = canvasPoint(e);
  if (p.x < 0 || p.y < 0 || p.x >= wand.w || p.y >= wand.h) return;
  const zone = zoneIndexAt(p.y * wand.w + p.x);
  if (zone >= 0) dropZone(zone);
});

wandTol.addEventListener('input', () => {
  wandTolOut.textContent = wandTol.value;
  refreshWandMask();
});

wandGlobal.addEventListener('change', refreshWandMask);

document.getElementById('wandCancel').addEventListener('click', () => wandDialog.close());

document.getElementById('wandApply').addEventListener('click', () => {
  const name = wand.name;
  if (!name) return;
  endPlace();
  const m = finalMask();
  // Nothing to save: no pixel removed or replaced, size and position unchanged
  const changed = (m && m.some(v => v)) || (wand.restore && wand.restore.some(v => v)) || wand.resized ||
    (wand.keep && wand.keep.some(v => v)) || wand.base !== images[name].img ||
    wand.place.x || wand.place.y || wand.place.s !== 1;
  if (!changed) {
    wandDialog.close();
    return;
  }
  // Same output as the preview, so what you see is what gets saved
  const out = buildOutput(m);
  const source = toCanvas(new ImageData(new Uint8ClampedArray(originalPixels()), wand.w, wand.h));
  toCanvas(out).toBlob(blob => {
    if (!originals[name]) originals[name] = files[name];
    sources[name] = source;
    loadFile(name, new File([blob], `${name}.png`, { type: 'image/png' }), true);
    wandDialog.close();
    setStatus(translations[currentLang].wandDone, 'ok');
  }, 'image/png');
});

wandRestoreBtn.addEventListener('click', () => {
  const name = wand.name;
  if (!name || !originals[name]) return;
  const original = originals[name];
  delete originals[name];
  loadFile(name, original);
  wandDialog.close();
  setStatus(translations[currentLang].wandRestored, 'ok');
});

// Buttons created here did not exist yet during the first setLanguage call
appReady = true;
applyTarget();
setLanguage(currentLang);

// ---------- Tutorials ----------
const tutoDialog = document.getElementById('tutoDialog');
// Tutorial content comes from the translations (tutoBody)
function renderTuto() {
  const el = document.getElementById('tutoContent');
  if (el) el.innerHTML = translations[currentLang].tutoBody;
}

document.getElementById('tutoBtn').addEventListener('click', () => tutoDialog.showModal());
document.getElementById('tutoClose').addEventListener('click', () => tutoDialog.close());

// Initial preview
updatePreview();
