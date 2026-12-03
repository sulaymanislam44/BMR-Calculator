// ===== HTML এলিমেন্ট দ্রুত ধরার সহজ ফাংশন =====
const el = id => document.getElementById(id);
const form = el('bmrForm');
const errorBox = el('error');
const resultBox = el('result');

// ===== সেটিংস: এখানের সংখ্যা বদলে নিজের মতো কাস্টমাইজ করতে পারবেন =====
const SETTINGS = {
  deficit: 500,      // ওজন কমাতে TDEE থেকে কত ক্যালোরি বাদ দেবে
  surplus: 300,      // ওজন বাড়াতে TDEE-এর সাথে কত যোগ করবে
  minFemale: 1200,   // নারীদের জন্য নিরাপদ সর্বনিম্ন ক্যালোরি
  minMale: 1500,     // পুরুষদের জন্য নিরাপদ সর্বনিম্ন ক্যালোরি
  protein: 0.20,     // মোট ক্যালোরির কত অংশ প্রোটিন (২০%)
  carb: 0.50,        // কার্বোহাইড্রেট (৫০%)
  fat: 0.30          // ফ্যাট (৩০%)
};
const STORAGE_KEY = 'bmrCalcData';   // ব্রাউজারে তথ্য সংরক্ষণের নাম
let shareText = '';                  // শেয়ার করার লেখা এখানে জমা থাকবে

// ===== সংখ্যাকে বাংলা অঙ্কে রূপান্তর (১৮৫০ → ১,৮৫০) =====
function toBangla(num, decimals = 0) {
  const digits = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
  return Number(num)
    .toLocaleString('en-US', { maximumFractionDigits: decimals })
    .replace(/\d/g, d => digits[d]);
}

// ===== BMR হিসাব: Mifflin-St Jeor সূত্র =====
function calculateBMR(gender, age, weight, height) {
  const base = (10 * weight) + (6.25 * height) - (5 * age);
  return gender === 'male' ? base + 5 : base - 161;   // পুরুষ +৫, নারী −১৬১
}

// ===== ইনপুট যাচাই (সব মান কেজি ও সেমিতে রূপান্তরের পর) =====
function validate(age, weight, height) {
  if (!age || !weight || !height) return 'অনুগ্রহ করে সবগুলো ঘর পূরণ করুন।';
  if (age < 15 || age > 100) return 'বয়স ১৫ থেকে ১০০ বছরের মধ্যে হতে হবে।';
  if (weight < 20 || weight > 300) return 'ওজন সঠিক নয় (২০-৩০০ কেজির মধ্যে দিন)।';
  if (height < 100 || height > 250) return 'উচ্চতা সঠিক নয় (১০০-২৫০ সেমির মধ্যে দিন)।';
  return null;
}

// ===== একক পরিবর্তন: মেট্রিক (কেজি, সেমি) ↔ ইম্পেরিয়াল (পাউন্ড, ফুট-ইঞ্চি) =====
// convert = true হলে আগে লেখা মানগুলোও নতুন এককে বদলে দেবে
function setUnit(unit, convert) {
  const imp = unit === 'imperial';

  if (convert) {
    const w = parseFloat(el('weight').value);
    if (w) el('weight').value = (imp ? w / 0.45359237 : w * 0.45359237).toFixed(1);

    if (imp) {
      const cm = parseFloat(el('height').value);
      if (cm) {
        let ft = Math.floor(cm / 2.54 / 12);
        let inch = Math.round((cm / 2.54) % 12);
        if (inch === 12) { ft += 1; inch = 0; }   // ১২ ইঞ্চি হলে ১ ফুট ধরা
        el('feet').value = ft;
        el('inches').value = inch;
      }
    } else {
      const ft = parseFloat(el('feet').value) || 0;
      const inch = parseFloat(el('inches').value) || 0;
      if (ft || inch) el('height').value = Math.round((ft * 12 + inch) * 2.54);
    }
  }

  // লেবেল ও ঘর দেখানো/লুকানো
  el('weightLabel').textContent = imp ? 'ওজন (পাউন্ড)' : 'ওজন (কেজি)';
  el('heightLabel').textContent = imp ? 'উচ্চতা (ফুট ও ইঞ্চি)' : 'উচ্চতা (সেমি)';
  el('height').hidden = imp;
  el('ftinBox').hidden = !imp;
}

// ===== ফর্ম থেকে মান পড়ে কেজি ও সেমিতে ফেরত দেয় =====
function readInputs() {
  const unit = document.querySelector('input[name="unit"]:checked').value;
  const imp = unit === 'imperial';
  const weightRaw = parseFloat(el('weight').value);
  const heightCm = imp
    ? ((parseFloat(el('feet').value) || 0) * 12 + (parseFloat(el('inches').value) || 0)) * 2.54
    : parseFloat(el('height').value);

  return {
    unit,
    gender: document.querySelector('input[name="gender"]:checked').value,
    age: parseFloat(el('age').value),
    weight: imp ? weightRaw * 0.45359237 : weightRaw,   // সবসময় কেজিতে
    height: heightCm,                                    // সবসময় সেমিতে
    activity: parseFloat(el('activity').value)
  };
}

// ===== ব্রাউজারে তথ্য সংরক্ষণ ও ফেরত আনা (পরের বার আবার লিখতে হবে না) =====
function saveInputs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      unit: document.querySelector('input[name="unit"]:checked').value,
      gender: document.querySelector('input[name="gender"]:checked').value,
      age: el('age').value, weight: el('weight').value, height: el('height').value,
      feet: el('feet').value, inches: el('inches').value, activity: el('activity').value
    }));
  } catch (e) { /* স্টোরেজ বন্ধ থাকলে কিছু করার নেই */ }
}

function loadInputs() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!d) return;
    el(d.unit).checked = true;
    el(d.gender).checked = true;
    ['age', 'weight', 'height', 'feet', 'inches', 'activity'].forEach(k => { el(k).value = d[k]; });
    setUnit(d.unit, false);
  } catch (e) { /* ভুল তথ্য থাকলে উপেক্ষা */ }
}

// ===== দেশীয় খাবারের নমুনা: ক্যালোরির অংশ অনুযায়ী পরিমাণ হিসাব =====
// ধরা হয়েছে: ১ কাপ ভাত ≈ ২০০ ক্যালোরি, ১টি রুটি ≈ ১০০ ক্যালোরি
function buildMeals(tdee) {
  const half = n => Math.max(0.5, Math.round(n * 2) / 2);   // ০.৫ এর গুণিতকে মেলানো
  const ruti = Math.max(1, Math.round(tdee * 0.25 * 0.5 / 100));
  const lunchRice = half(tdee * 0.35 * 0.5 / 200);
  const dinnerRice = half(tdee * 0.30 * 0.45 / 200);

  return [
    { name: 'সকালের নাস্তা', share: 0.25, food: `${toBangla(ruti)}টি রুটি, ১টি ডিম, সবজি ও ১টি কলা` },
    { name: 'দুপুরের খাবার', share: 0.35, food: `${toBangla(lunchRice, 1)} কাপ ভাত, ১ টুকরো মাছ বা মুরগি, ১ বাটি ডাল ও সবজি` },
    { name: 'বিকেলের নাস্তা', share: 0.10, food: 'এক মুঠো বাদাম, মৌসুমি ফল বা ১ বাটি টক দই' },
    { name: 'রাতের খাবার', share: 0.30, food: `${toBangla(dinnerRice, 1)} কাপ ভাত (বা রুটি), মাছ-মাংস বা ডিম ও প্রচুর সবজি` }
  ].map(m => `<strong>${m.name}</strong> (প্রায় ${toBangla(tdee * m.share)} ক্যালোরি): ${m.food}`);
}

// ===== স্বাস্থ্য পরামর্শ: ক্যালোরি ও কার্যকলাপ অনুযায়ী =====
function buildTips(tdee, activity) {
  const tips = [];

  if (tdee < 1800) {
    tips.push('আপনার ক্যালোরি চাহিদা তুলনামূলক কম, তাই কম খাবারেও বেশি পুষ্টি আছে এমন খাবার (ডাল, ডিম, সবজি, মাছ) বেছে নিন।');
  } else if (tdee < 2500) {
    tips.push('ভাত-রুটির পরিমাণ মাঝারি রাখুন এবং প্রতিবেলায় প্রোটিন ও সবজি যোগ করুন।');
  } else {
    tips.push('আপনার চাহিদা বেশি, তাই ৫-৬ বারে ভাগ করে খান এবং বাদাম, দুধ, কলা ও ডিমের মতো পুষ্টিকর খাবার রাখুন।');
  }

  if (activity <= 1.2) {
    tips.push('দিনে অন্তত ৩০ মিনিট হাঁটার অভ্যাস করুন এবং প্রতি ঘণ্টায় একবার উঠে দাঁড়ান।');
  } else if (activity >= 1.725) {
    tips.push('অতিরিক্ত পরিশ্রমের কারণে পর্যাপ্ত ঘুম (৭-৮ ঘণ্টা) ও বিশ্রাম নিশ্চিত করুন।');
  } else {
    tips.push('নিয়মিত ব্যায়ামের সাথে সপ্তাহে ২-৩ দিন শক্তি-বর্ধক (স্ট্রেংথ) ব্যায়াম যোগ করুন।');
  }

  tips.push('ওজন কমানো বা বাড়ানোর ক্ষেত্রে সপ্তাহে আধা কেজির বেশি পরিবর্তনের চেষ্টা করবেন না।');
  tips.push('চিনি, ভাজাপোড়া ও প্রক্রিয়াজাত খাবার কমিয়ে ফল, সবজি ও আঁশযুক্ত খাবার বাড়ান।');
  return tips;
}

// ===== ফলাফল পর্দায় দেখানো =====
function showResult(bmr, tdee, d) {
  const minCal = d.gender === 'male' ? SETTINGS.minMale : SETTINGS.minFemale;
  const lose = Math.max(tdee - SETTINGS.deficit, minCal);   // নিরাপদ সীমার নিচে নামবে না
  const gain = tdee + SETTINGS.surplus;

  el('bmrValue').textContent = toBangla(bmr);
  el('tdeeValue').textContent = toBangla(tdee);
  el('loseValue').textContent = toBangla(lose);
  el('keepValue').textContent = toBangla(tdee);
  el('gainValue').textContent = toBangla(gain);

  // ম্যাক্রো (গ্রামে): প্রোটিন ও কার্ব ১ গ্রামে ৪ ক্যালোরি, ফ্যাট ১ গ্রামে ৯ ক্যালোরি
  el('proteinValue').textContent = toBangla(tdee * SETTINGS.protein / 4);
  el('carbValue').textContent = toBangla(tdee * SETTINGS.carb / 4);
  el('fatValue').textContent = toBangla(tdee * SETTINGS.fat / 9);
  // পানি: প্রতি কেজি ওজনে প্রায় ৩৩ মিলি
  el('waterValue').textContent = toBangla(d.weight * 0.033, 1);

  // খাবারের নমুনা ও পরামর্শ তালিকা বানানো
  fillList('meals', buildMeals(tdee), true);
  fillList('tips', buildTips(tdee, d.activity), false);

  shareText = `আমার BMR ${toBangla(bmr)} ক্যালোরি এবং দৈনিক ক্যালোরি চাহিদা ${toBangla(tdee)} ক্যালোরি। আপনিও হিসাব করুন: ${location.href}`;

  resultBox.hidden = false;
  resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// তালিকায় আইটেম বসানো (html = true হলে বোল্ড ট্যাগ কাজ করবে)
function fillList(id, items, html) {
  const ul = el(id);
  ul.innerHTML = '';
  items.forEach(text => {
    const li = document.createElement('li');
    if (html) li.innerHTML = text; else li.textContent = text;
    ul.appendChild(li);
  });
}

// ===== "হিসাব করুন" বাটন =====
form.addEventListener('submit', function (e) {
  e.preventDefault();
  const d = readInputs();

  const message = validate(d.age, d.weight, d.height);
  if (message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    resultBox.hidden = true;
    return;
  }
  errorBox.hidden = true;

  const bmr = calculateBMR(d.gender, d.age, d.weight, d.height);
  const tdee = bmr * d.activity;   // TDEE = BMR × কার্যকলাপের গুণক

  saveInputs();
  showResult(bmr, tdee, d);
});

// ===== একক বদলানোর বাটন =====
document.querySelectorAll('input[name="unit"]').forEach(r =>
  r.addEventListener('change', () => setUnit(r.value, true)));

// ===== "মুছে ফেলুন" বাটন =====
form.addEventListener('reset', function () {
  resultBox.hidden = true;
  errorBox.hidden = true;
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  setTimeout(() => setUnit('metric', false), 0);   // রিসেটের পর মেট্রিকে ফেরা
});

// ===== হোয়াটসঅ্যাপ শেয়ার ও প্রিন্ট =====
el('shareBtn').addEventListener('click', () =>
  window.open('https://wa.me/?text=' + encodeURIComponent(shareText), '_blank'));
el('printBtn').addEventListener('click', () => window.print());

// ===== পেজ খুললে আগের সংরক্ষিত তথ্য ফিরিয়ে আনা =====
loadInputs();
