(function () {
  'use strict';

  const root = document.documentElement;
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const TZ = 'Europe/Moscow';
  const SLOT_START = 11 * 60;
  const SLOT_END = 20 * 60;
  const SLOT_STEP = 30;
  const MIN_LEAD = 30;
  const CLOSE_MIN = 21 * 60;
  const WHATSAPP_PHONE = '79995294729';

  const SERVICES = {
    haircut: { name: 'Мужская стрижка', price: 1000 },
    kids: { name: 'Детская стрижка', price: 900 },
    machine: { name: 'Стрижка машинкой', price: 800 },
    shaved: { name: 'Стрижка налысо', price: 600 },
    beard: { name: 'Оформление бороды', price: 1000 },
    beardTint: { name: 'Тонирование бороды', price: 700 }
  };
  const MASTERS = { any: 'Любой мастер', farxod: 'Фарход', aziz: 'Азиз' };
  const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const WEEKDAYS_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  const pad2 = (value) => String(value).padStart(2, '0');
  const formatMinutes = (minutes) => `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
  const formatPrice = (value) => new Intl.NumberFormat('ru-RU').format(value);

  /* ---------- Тема ---------- */

  const themeToggle = $('#themeToggle');
  const metaTheme = $('meta[name="theme-color"]');
  const colorScheme = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  if (!root.getAttribute('data-theme')) {
    root.setAttribute('data-theme', colorScheme && colorScheme.matches ? 'dark' : 'light');
  }

  function syncThemeUi() {
    const dark = root.getAttribute('data-theme') === 'dark';
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
      themeToggle.setAttribute('title', dark ? 'Светлая тема' : 'Тёмная тема');
      themeToggle.setAttribute('aria-pressed', String(dark));
    }
    if (metaTheme) metaTheme.setAttribute('content', dark ? '#12100E' : '#F2EBDD');
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('barberbro-theme', next); } catch (error) {}
      syncThemeUi();
    });
  }

  if (colorScheme && colorScheme.addEventListener) {
    colorScheme.addEventListener('change', (event) => {
      let stored = null;
      try { stored = localStorage.getItem('barberbro-theme'); } catch (error) {}
      if (!stored) {
        root.setAttribute('data-theme', event.matches ? 'dark' : 'light');
        syncThemeUi();
      }
    });
  }
  syncThemeUi();

  /* ---------- Шапка и мобильное меню ---------- */

  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mobileNav = $('#mobileNav');

  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function setMenu(open) {
    if (!menuToggle || !mobileNav) return;
    menuToggle.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileNav.classList.toggle('is-open', open);
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      setMenu(!menuToggle.classList.contains('is-open'));
    });
    mobileNav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', (event) => {
      if (!mobileNav.classList.contains('is-open')) return;
      if (event.target.closest('#mobileNav') || event.target.closest('#menuToggle')) return;
      setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 960 && mobileNav.classList.contains('is-open')) setMenu(false);
    });
  }

  /* ---------- Московское время и статус «открыто» ---------- */

  function getMoscowParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
    const out = {};
    parts.forEach((part) => {
      if (part.type !== 'literal') out[part.type] = part.value;
    });
    return {
      year: Number(out.year),
      month: Number(out.month),
      day: Number(out.day),
      hour: Number(out.hour) % 24,
      minute: Number(out.minute)
    };
  }

  function updateOpenStatus() {
    const parts = getMoscowParts();
    const minutes = parts.hour * 60 + parts.minute;
    const open = minutes >= SLOT_START && minutes < CLOSE_MIN;
    let text;
    if (open) text = 'Сейчас открыто';
    else if (minutes < SLOT_START) text = 'Откроемся в 11:00';
    else text = 'Откроемся завтра в 11:00';

    $$('.js-open-status').forEach((element) => { element.textContent = text; });
    $$('.status-dot').forEach((dot) => { dot.classList.toggle('is-open', open); });
  }

  updateOpenStatus();
  window.setInterval(updateOpenStatus, 60000);

  /* ---------- Форма записи ---------- */

  const form = $('#bookingForm');
  const serviceSelect = $('#serviceSelect');
  const serviceHint = $('#serviceHint');
  const dateStrip = $('#dateStrip');
  const timeGrid = $('#timeGrid');
  const dateError = $('#dateError');
  const timeError = $('#timeError');
  const nameInput = $('#nameInput');
  const phoneInput = $('#phoneInput');
  const consent = $('#consent');
  const bookingCard = $('#bookingCard');
  const confirmDialog = $('#confirmDialog');
  const privacyDialog = $('#privacyDialog');

  function todayIsoFromParts(parts) {
    return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
  }

  function getDateInfo(offset, baseParts) {
    const p = baseParts || getMoscowParts();
    const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + offset, 12, 0, 0));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    const dow = dt.getUTCDay();
    return {
      offset,
      y, m, d, dow,
      iso: `${y}-${pad2(m)}-${pad2(d)}`,
      pretty: `${d} ${MONTHS_GEN[m - 1]} ${y}, ${WEEKDAYS_FULL[dow]}`
    };
  }

  function getSlotsForDate(iso) {
    const parts = getMoscowParts();
    const nowMinutes = parts.hour * 60 + parts.minute;
    const isToday = iso === todayIsoFromParts(parts);
    const slots = [];
    for (let t = SLOT_START; t <= SLOT_END; t += SLOT_STEP) {
      if (isToday && t < nowMinutes + MIN_LEAD) continue;
      slots.push(t);
    }
    return slots;
  }

  function clearDateError() {
    if (!dateError) return;
    dateError.hidden = true;
    dateStrip.removeAttribute('aria-invalid');
  }

  function clearTimeError() {
    if (!timeError) return;
    timeError.hidden = true;
    timeGrid.classList.remove('has-error');
    timeGrid.removeAttribute('aria-invalid');
  }

  function renderTimes() {
    if (!timeGrid || !form) return;
    const selectedDate = form.querySelector('input[name="date"]:checked');
    if (!selectedDate) {
      timeGrid.innerHTML = '<p class="time-empty">Сначала выберите дату визита.</p>';
      return;
    }
    const slots = getSlotsForDate(selectedDate.value);
    const previous = form.querySelector('input[name="time"]:checked');
    const wanted = previous ? previous.value : '';

    if (!slots.length) {
      timeGrid.innerHTML = '<p class="time-empty">На сегодня запись уже закрыта — выберите другую дату или позвоните нам.</p>';
      return;
    }

    timeGrid.innerHTML = slots.map((minutes) => {
      const label = formatMinutes(minutes);
      const checked = wanted === label ? ' checked' : '';
      return `<label class="time-option"><input class="sr-radio" type="radio" name="time" value="${label}"${checked}><span>${label}</span></label>`;
    }).join('');
  }

  function buildDates() {
    if (!dateStrip || !form) return;
    const parts = getMoscowParts();
    const dates = [];
    for (let offset = 0; offset <= 16 && dates.length < 15; offset += 1) {
      const info = getDateInfo(offset, parts);
      if (!getSlotsForDate(info.iso).length) continue;
      dates.push(info);
    }

    if (!dates.length) {
      dateStrip.innerHTML = '<p class="time-empty">Не удалось загрузить даты. Позвоните нам: +7 999 529-47-29.</p>';
      return;
    }

    dateStrip.innerHTML = dates.map((date, index) => {
      const small = date.offset === 0 ? 'сегодня' : date.offset === 1 ? 'завтра' : WEEKDAYS_SHORT[date.dow];
      const checked = index === 0 ? ' checked' : '';
      return `<label class="date-option"><input class="sr-radio" type="radio" name="date" value="${date.iso}" data-pretty="${date.pretty}"${checked}><span><small>${small}</small><strong>${date.d} ${MONTHS_SHORT[date.m - 1]}</strong></span></label>`;
    }).join('');

    renderTimes();
  }

  if (dateStrip) {
    buildDates();
    dateStrip.addEventListener('change', (event) => {
      if (event.target && event.target.name === 'date') {
        clearDateError();
        renderTimes();
      }
    });
  }

  if (timeGrid) {
    timeGrid.addEventListener('change', (event) => {
      if (event.target && event.target.name === 'time') clearTimeError();
    });
  }

  function updateServiceHint() {
    if (!serviceSelect || !serviceHint) return;
    const service = SERVICES[serviceSelect.value] || SERVICES.haircut;
    serviceHint.textContent = `Цена услуги — ${formatPrice(service.price)} ₽. Актуальный прайс — из карточки 2ГИС.`;
  }

  if (serviceSelect) {
    serviceSelect.addEventListener('change', updateServiceHint);
    updateServiceHint();
  }

  $$('.price-row').forEach((row) => {
    row.addEventListener('click', () => {
      const key = row.getAttribute('data-service');
      if (key && SERVICES[key] && serviceSelect) {
        serviceSelect.value = key;
        updateServiceHint();
      }
      const bookingSection = $('#booking');
      if (bookingSection) {
        bookingSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
      if (bookingCard) {
        bookingCard.classList.remove('is-flash');
        void bookingCard.offsetWidth;
        bookingCard.classList.add('is-flash');
      }
      window.setTimeout(() => {
        if (serviceSelect) {
          try { serviceSelect.focus({ preventScroll: true }); } catch (error) { serviceSelect.focus(); }
        }
      }, reduceMotion ? 0 : 520);
    });
  });

  /* ---------- Телефон и ошибки ---------- */

  function formatPhone(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.charAt(0) === '8') digits = `7${digits.slice(1)}`;
    if (digits.charAt(0) !== '7') digits = `7${digits}`;
    digits = digits.slice(0, 11);
    let result = '+7';
    if (digits.length > 1) result += ` (${digits.slice(1, 4)}`;
    if (digits.length >= 5) result += `) ${digits.slice(4, 7)}`;
    if (digits.length >= 8) result += `-${digits.slice(7, 9)}`;
    if (digits.length >= 10) result += `-${digits.slice(9, 11)}`;
    return result;
  }

  function isValidPhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    return digits.length === 11 && digits.charAt(0) === '7';
  }

  const errorFields = {
    name: { input: nameInput, error: $('#nameError') },
    phone: { input: phoneInput, error: $('#phoneError') },
    consent: { input: consent, error: $('#consentError') }
  };

  function showFieldError(field) {
    const item = errorFields[field];
    if (!item) return;
    if (item.input) item.input.setAttribute('aria-invalid', 'true');
    if (item.error) item.error.hidden = false;
  }

  function clearFieldError(field) {
    const item = errorFields[field];
    if (!item) return;
    if (item.input) item.input.removeAttribute('aria-invalid');
    if (item.error) item.error.hidden = true;
  }

  if (nameInput) {
    nameInput.addEventListener('input', () => {
      if (nameInput.value.trim().length >= 2) clearFieldError('name');
    });
    nameInput.addEventListener('blur', () => {
      const value = nameInput.value.trim();
      if (value && value.length < 2) showFieldError('name');
    });
  }

  if (phoneInput) {
    phoneInput.addEventListener('input', (event) => {
      const raw = phoneInput.value;
      const digits = raw.replace(/\D/g, '');
      const deleting = event.inputType === 'deleteContentBackward' || event.inputType === 'deleteContentForward';
      if (deleting && digits.length <= 1) {
        phoneInput.value = '';
        return;
      }
      phoneInput.value = formatPhone(raw);
      if (isValidPhone(phoneInput.value)) clearFieldError('phone');
    });
    phoneInput.addEventListener('blur', () => {
      if (phoneInput.value && !isValidPhone(phoneInput.value)) showFieldError('phone');
    });
  }

  if (consent) {
    consent.addEventListener('change', () => {
      if (consent.checked) clearFieldError('consent');
    });
  }

  /* ---------- Модальные окна ---------- */

  function syncModalState() {
    const anyOpen = !!document.querySelector('dialog[open]');
    document.body.classList.toggle('modal-open', anyOpen);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    syncModalState();
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    syncModalState();
  }

  [confirmDialog, privacyDialog].forEach((dialog) => {
    if (!dialog) return;
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
    dialog.addEventListener('close', syncModalState);
  });

  const waConfirm = $('#waConfirm');
  const waFallback = $('#waFallback');

  function getSelectedMasterLabel() {
    const checked = form ? form.querySelector('input[name="master"]:checked') : null;
    if (!checked) return 'Любой мастер';
    return checked.getAttribute('data-label') || MASTERS[checked.value] || checked.value;
  }

  function openConfirm() {
    if (!form || !confirmDialog) return;
    const service = SERVICES[serviceSelect.value] || SERVICES.haircut;
    const dateInput = form.querySelector('input[name="date"]:checked');
    const timeInput = form.querySelector('input[name="time"]:checked');
    const master = getSelectedMasterLabel();
    const name = nameInput.value.trim().replace(/\s+/g, ' ');
    const phone = phoneInput.value.trim();
    const datePretty = dateInput ? dateInput.getAttribute('data-pretty') : '';
    const timeValue = timeInput ? timeInput.value : '';

    $('#confirmService').textContent = service.name;
    $('#confirmMaster').textContent = master;
    $('#confirmDate').textContent = datePretty || '—';
    $('#confirmTime').textContent = timeValue || '—';
    $('#confirmName').textContent = name;
    $('#confirmPhone').textContent = phone;
    $('#confirmPrice').textContent = `${formatPrice(service.price)} ₽`;

    const message = [
      'Здравствуйте! Хочу записаться в BarberBro.',
      `Услуга: ${service.name} (${formatPrice(service.price)} ₽)`,
      `Мастер: ${master}`,
      `Дата: ${datePretty}`,
      `Время: ${timeValue}`,
      `Имя: ${name}`,
      `Телефон: ${phone}`
    ].join('\n');

    if (waConfirm) {
      waConfirm.href = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
    }
    if (waFallback) waFallback.hidden = true;

    openDialog(confirmDialog);
    window.setTimeout(() => {
      if (!waConfirm) return;
      try { waConfirm.focus({ preventScroll: true }); } catch (error) { waConfirm.focus(); }
    }, 40);
  }

  function focusFirstInvalid(element) {
    if (!element) return;
    const target = element.closest('label') || element;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    try { element.focus({ preventScroll: true }); } catch (error) { element.focus(); }
  }

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      let firstInvalid = null;

      const checkedDate = form.querySelector('input[name="date"]:checked');
      if (!checkedDate) {
        if (dateError) dateError.hidden = false;
        dateStrip.setAttribute('aria-invalid', 'true');
        firstInvalid = dateStrip.querySelector('input[name="date"]');
      }

      const checkedTime = form.querySelector('input[name="time"]:checked');
      if (!checkedTime) {
        if (timeError) timeError.hidden = false;
        timeGrid.classList.add('has-error');
        timeGrid.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = timeGrid.querySelector('input[name="time"]');
      }

      const nameValue = nameInput.value.trim();
      if (nameValue.length < 2) {
        showFieldError('name');
        if (!firstInvalid) firstInvalid = nameInput;
      }

      if (!isValidPhone(phoneInput.value)) {
        showFieldError('phone');
        if (!firstInvalid) firstInvalid = phoneInput;
      }

      if (!consent.checked) {
        showFieldError('consent');
        if (!firstInvalid) firstInvalid = consent;
      }

      if (firstInvalid) {
        focusFirstInvalid(firstInvalid);
        return;
      }

      openConfirm();
    });
  }

  const closeConfirm = $('#closeConfirm');
  const editBooking = $('#editBooking');
  const closePrivacy = $('#closePrivacy');
  const privacyOpen = $('#privacyOpen');
  const privacyDone = $('#privacyDone');

  if (closeConfirm) closeConfirm.addEventListener('click', () => closeDialog(confirmDialog));
  if (editBooking) {
    editBooking.addEventListener('click', () => {
      closeDialog(confirmDialog);
      window.setTimeout(() => {
        if (!serviceSelect) return;
        try { serviceSelect.focus({ preventScroll: false }); } catch (error) { serviceSelect.focus(); }
      }, 40);
    });
  }
  if (waConfirm && waFallback) {
    waConfirm.addEventListener('click', () => { waFallback.hidden = false; });
  }

  if (privacyOpen) {
    privacyOpen.addEventListener('click', () => {
      openDialog(privacyDialog);
      window.setTimeout(() => {
        if (!privacyDone) return;
        try { privacyDone.focus({ preventScroll: true }); } catch (error) { privacyDone.focus(); }
      }, 40);
    });
  }
  if (closePrivacy) closePrivacy.addEventListener('click', () => closeDialog(privacyDialog));
  if (privacyDone) privacyDone.addEventListener('click', () => closeDialog(privacyDialog));

  /* ---------- Год в подвале ---------- */

  const yearElement = $('#year');
  if (yearElement) yearElement.textContent = String(new Date().getFullYear());
})();
