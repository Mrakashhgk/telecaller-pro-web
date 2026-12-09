import { db } from './db.js';
import { state } from './state.js';
import { showToast, vibrate } from './utils/helpers.js';

let enteredPin = '';
let wizardStep = 1;
const wizardData = {
  userName: '',
  userPhone: '',
  pin: '',
  securityQuestion: 'आपके पहले स्कूल का नाम?',
  securityAnswer: '',
  registerName: 'A',
  currency: '₹',
  target: 50
};

export function initAuth(onAuthenticated) {
  const authScreen = document.getElementById('authScreen');
  const appShell = document.getElementById('appShell');
  const setupWizard = document.getElementById('setupWizard');
  const pinLoginBox = document.getElementById('pinLoginBox');

  const isFirstTime = !state.settings || !state.settings.pin;
  const sessionUnlocked = sessionStorage.getItem('tcl_unlocked') === '1';

  if (!isFirstTime && sessionUnlocked) {
    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    onAuthenticated();
    return;
  }

  authScreen.classList.remove('hidden');
  appShell.classList.add('hidden');

  if (isFirstTime) {
    setupWizard.classList.remove('hidden');
    pinLoginBox.classList.add('hidden');
    renderWizardStep(onAuthenticated);
  } else {
    setupWizard.classList.add('hidden');
    pinLoginBox.classList.remove('hidden');
    document.getElementById('welcomeUserText').textContent =
      `नमस्ते ${state.settings.userName || 'User'}! अपना 4-अंकों का PIN डालें`;
    setupKeypad(onAuthenticated);
  }
}

function renderWizardStep(onAuthenticated) {
  const body = document.getElementById('wizardBody');
  const stepLabel = document.getElementById('wizardStepLabel');
  const fill = document.getElementById('wizardProgressFill');
  const prevBtn = document.getElementById('wizardPrevBtn');
  const nextBtn = document.getElementById('wizardNextBtn');

  stepLabel.textContent = `Step ${wizardStep} / 5`;
  fill.style.width = `${wizardStep * 20}%`;
  prevBtn.classList.toggle('hidden', wizardStep === 1);
  nextBtn.textContent = wizardStep === 5 ? '🚀 ऐप शुरू करें' : 'आगे बढ़ें →';

  if (wizardStep === 1) {
    body.innerHTML = `
      <h3>1. अपना परिचय दें</h3>
      <div class="form-group">
        <label>आपका नाम *</label>
        <input id="wizName" class="input" placeholder="उदा. राहुल शर्मा" value="${wizardData.userName}" />
      </div>
      <div class="form-group">
        <label>मोबाइल नंबर</label>
        <input id="wizPhone" class="input" type="tel" maxlength="10" placeholder="9876543210" value="${wizardData.userPhone}" />
      </div>
    `;
  } else if (wizardStep === 2) {
    body.innerHTML = `
      <h3>2. सुरक्षा PIN सेट करें</h3>
      <div class="form-group">
        <label>4-अंकों का नया PIN *</label>
        <input id="wizPin" class="input mono" type="password" inputmode="numeric" maxlength="4" placeholder="****" value="${wizardData.pin}" />
      </div>
      <div class="form-group">
        <label>Security Question (PIN भूलने पर)</label>
        <input id="wizSecQ" class="input" value="${wizardData.securityQuestion}" />
      </div>
      <div class="form-group">
        <label>Security Answer *</label>
        <input id="wizSecA" class="input" placeholder="अपना उत्तर लिखें" value="${wizardData.securityAnswer}" />
      </div>
    `;
  } else if (wizardStep === 3) {
    body.innerHTML = `
      <h3>3. पहला Register बनाएँ</h3>
      <p class="muted">लीड्स को अलग-अलग रजिस्टर (A, B, C) में बाँट सकते हैं।</p>
      <div class="form-group">
        <label>रजिस्टर का नाम</label>
        <input id="wizReg" class="input" maxlength="12" value="${wizardData.registerName}" />
      </div>
    `;
  } else if (wizardStep === 4) {
    body.innerHTML = `
      <h3>4. Currency Symbol चुनें</h3>
      <div class="form-group">
        <label>मुद्रा चिह्न (Currency)</label>
        <select id="wizCurr" class="select">
          <option value="₹" ${wizardData.currency === '₹' ? 'selected' : ''}>₹ (INR - Indian Rupee)</option>
          <option value="$" ${wizardData.currency === '$' ? 'selected' : ''}>$ (USD)</option>
          <option value="€" ${wizardData.currency === '€' ? 'selected' : ''}>€ (EUR)</option>
        </select>
      </div>
    `;
  } else if (wizardStep === 5) {
    body.innerHTML = `
      <h3>5. रोज़ाना कॉल लक्ष्य (Daily Target)</h3>
      <div class="form-group">
        <label>प्रतिदिन कितनी कॉल्स का लक्ष्य है?</label>
        <input id="wizTarget" class="input mono" type="number" min="5" max="1000" value="${wizardData.target}" />
      </div>
    `;
  }

  prevBtn.onclick = () => {
    if (wizardStep > 1) {
      wizardStep--;
      renderWizardStep(onAuthenticated);
    }
  };

  nextBtn.onclick = async () => {
    if (wizardStep === 1) {
      const name = document.getElementById('wizName').value.trim();
      if (!name) return showToast('कृपया अपना नाम लिखें');
      wizardData.userName = name;
      wizardData.userPhone = document.getElementById('wizPhone').value.trim();
    } else if (wizardStep === 2) {
      const pin = document.getElementById('wizPin').value.trim();
      const ans = document.getElementById('wizSecA').value.trim();
      if (!/^\d{4}$/.test(pin)) return showToast('कृपया 4 अंकों का PIN डालें');
      if (!ans) return showToast('कृपया Security Answer लिखें');
      wizardData.pin = pin;
      wizardData.securityQuestion = document.getElementById('wizSecQ').value.trim() || wizardData.securityQuestion;
      wizardData.securityAnswer = ans;
    } else if (wizardStep === 3) {
      wizardData.registerName = document.getElementById('wizReg').value.trim() || 'A';
    } else if (wizardStep === 4) {
      wizardData.currency = document.getElementById('wizCurr').value;
    } else if (wizardStep === 5) {
      wizardData.target = Number(document.getElementById('wizTarget').value) || 50;
      const updated = {
        ...state.settings,
        userName: wizardData.userName,
        userPhone: wizardData.userPhone,
        pin: wizardData.pin,
        securityQuestion: wizardData.securityQuestion,
        securityAnswer: wizardData.securityAnswer,
        currency: wizardData.currency,
        target: wizardData.target
      };
      await db.saveSettings(updated);
      state.settings = updated;

      const reg0 = state.registers[0];
      if (reg0) {
        reg0.name = wizardData.registerName;
        await db.put('registers', reg0.id, reg0);
      }

      sessionStorage.setItem('tcl_unlocked', '1');
      document.getElementById('authScreen').classList.add('hidden');
      document.getElementById('appShell').classList.remove('hidden');
      showToast('स्वागत है! Setup पूरा हुआ 🎉');
      onAuthenticated();
      return;
    }
    wizardStep++;
    renderWizardStep(onAuthenticated);
  };
}

function setupKeypad(onAuthenticated) {
  const keypad = document.getElementById('pinKeypad');
  const dots = document.querySelectorAll('#pinDots span');
  const errEl = document.getElementById('pinErrorMsg');

  const updateDots = () => {
    dots.forEach((d, idx) => d.classList.toggle('filled', idx < enteredPin.length));
  };

  keypad.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    vibrate(20);
    errEl.textContent = '';
    const key = btn.dataset.key;
    if (key === 'clear') {
      enteredPin = '';
    } else if (key === 'back') {
      enteredPin = enteredPin.slice(0, -1);
    } else if (enteredPin.length < 4) {
      enteredPin += key;
    }
    updateDots();

    if (enteredPin.length === 4) {
      if (enteredPin === state.settings.pin) {
        enteredPin = '';
        updateDots();
        sessionStorage.setItem('tcl_unlocked', '1');
        document.getElementById('authScreen').classList.add('hidden');
        document.getElementById('appShell').classList.remove('hidden');
        onAuthenticated();
      } else {
        vibrate([60, 40, 60]);
        errEl.textContent = 'गलत PIN! दोबारा प्रयास करें।';
        enteredPin = '';
        setTimeout(updateDots, 250);
      }
    }
  };

  document.getElementById('forgotPinBtn').onclick = async () => {
    const q = state.settings.securityQuestion || 'Security Question';
    const ans = prompt(`${q}\nअपना उत्तर लिखें:`);
    if (ans && ans.trim().toLowerCase() === (state.settings.securityAnswer || '').trim().toLowerCase()) {
      const newPin = prompt('सही उत्तर! नया 4-अंकों का PIN सेट करें:');
      if (newPin && /^\d{4}$/.test(newPin)) {
        state.settings.pin = newPin;
        await db.saveSettings(state.settings);
        showToast('नया PIN सेव हो गया!');
      } else {
        showToast('4 अंकों का मान्य PIN डालें');
      }
    } else if (ans !== null) {
      showToast('उत्तर मेल नहीं खाया');
    }
  };
}

export function lockApp() {
  sessionStorage.removeItem('tcl_unlocked');
  enteredPin = '';
  location.reload();
}
