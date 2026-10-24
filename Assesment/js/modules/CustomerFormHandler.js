/**
 * CustomerFormHandler Class (ES6 Module)
 * Swan Solution Pvt. Ltd. - Hotel Management System
 * 
 * Handles guest registration form validation, event delegation,
 * real-time feedback, localStorage persistence, and UI notifications.
 */

import { addGuest } from './storage.js';

export class CustomerFormHandler {
  /**
   * @param {string|HTMLFormElement} formSelector Form element or CSS selector
   * @param {Object} options Configuration options
   */
  constructor(formSelector = '#guestRegistrationForm', options = {}) {
    this.form = typeof formSelector === 'string' ? document.querySelector(formSelector) : formSelector;
    this.messageContainer = document.querySelector(options.messageContainerId || '#formAlertBox');
    this.options = options;

    if (!this.form) {
      console.warn(`[CustomerFormHandler] Form element not found: ${formSelector}`);
      return;
    }

    // Cache input elements
    this.fields = {
      fullName: this.form.querySelector('#fullName'),
      phoneNumber: this.form.querySelector('#phoneNumber'),
      email: this.form.querySelector('#email'),
      address: this.form.querySelector('#address'),
      aadharNumber: this.form.querySelector('#aadharNumber'),
      checkInDate: this.form.querySelector('#checkInDate'),
      checkOutDate: this.form.querySelector('#checkOutDate'),
      noOfAdults: this.form.querySelector('#noOfAdults'),
      purposeOfVisit: this.form.querySelector('#purposeOfVisit')
    };

    // Tracking state
    this.touchedFields = new Set();
    this.errors = {};

    this.init();
  }

  /**
   * Initialize event delegation and date constraints
   */
  init() {
    this.setupDateConstraints();
    this.bindEvents();
    this.updateGuestCountBadge();
  }

  /**
   * Enforce that check-in cannot be in the past
   */
  setupDateConstraints() {
    const today = new Date().toISOString().split('T')[0];
    if (this.fields.checkInDate) {
      this.fields.checkInDate.setAttribute('min', today);
    }
    if (this.fields.checkOutDate) {
      this.fields.checkOutDate.setAttribute('min', today);
    }
  }

  /**
   * Set up Event Delegation for all form events:
   * Uses single listener points on this.form for 'input', 'focusout' (blur), 'change', and 'click'
   */
  bindEvents() {
    // 1. Delegated 'input' listener for real-time validation & formatting
    this.form.addEventListener('input', (event) => {
      const target = event.target;
      if (!target || !target.name) return;

      // Real-time input sanitization/masking
      this.handleInputMasking(target);

      // Mark touched and validate in real-time
      this.touchedFields.add(target.name);
      this.validateField(target);

      // Special check: when check-in date changes, update checkout min date & revalidate checkout
      if (target.id === 'checkInDate') {
        if (this.fields.checkOutDate) {
          this.fields.checkOutDate.setAttribute('min', target.value || new Date().toISOString().split('T')[0]);
          if (this.touchedFields.has('checkOutDate') || this.fields.checkOutDate.value) {
            this.validateField(this.fields.checkOutDate);
          }
        }
      }
    });

    // 2. Delegated 'focusout' (blur) listener for completion validation
    this.form.addEventListener('focusout', (event) => {
      const target = event.target;
      if (!target || !target.name) return;
      this.touchedFields.add(target.name);
      this.validateField(target);
    });

    // 3. Delegated 'change' listener (for date pickers or select dropdowns)
    this.form.addEventListener('change', (event) => {
      const target = event.target;
      if (!target || !target.name) return;
      this.touchedFields.add(target.name);
      this.validateField(target);
    });

    // 4. Delegated 'click' listener for form action buttons (Reset, Sample Fill, etc.)
    this.form.addEventListener('click', (event) => {
      const actionBtn = event.target.closest('[data-action]');
      if (!actionBtn) return;

      const action = actionBtn.dataset.action;
      if (action === 'reset-form') {
        event.preventDefault();
        this.clearForm();
      } else if (action === 'fill-sample') {
        event.preventDefault();
        this.fillSampleData();
      }
    });

    // 5. Form submission handler
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.handleSubmit();
    });

    // 6. Native reset handler
    this.form.addEventListener('reset', () => {
      setTimeout(() => this.clearValidationStyles(), 10);
    });
  }

  /**
   * Handle real-time input sanitization (ensures numeric digits for phone and Aadhar)
   * @param {HTMLElement} target 
   */
  handleInputMasking(target) {
    if (target.id === 'phoneNumber') {
      // Remove any non-digits, cap at 10 digits
      target.value = target.value.replace(/\D/g, '').slice(0, 10);
    } else if (target.id === 'aadharNumber') {
      // Remove any non-digits, cap at 12 digits
      target.value = target.value.replace(/\D/g, '').slice(0, 12);
    } else if (target.id === 'noOfAdults') {
      // Clean positive integer
      if (target.value && parseInt(target.value, 10) < 1) {
        target.value = '1';
      }
    }
  }

  /**
   * Validate a single form field and render feedback
   * @param {HTMLElement} field 
   * @returns {boolean} True if field is valid
   */
  validateField(field) {
    const name = field.name || field.id;
    const value = field.value ? field.value.trim() : '';
    let errorMessage = '';

    switch (name) {
      case 'fullName':
        if (!value) {
          errorMessage = 'Full Name is required.';
        } else if (value.length < 3) {
          errorMessage = 'Full Name must be at least 3 characters.';
        } else if (!/^[a-zA-Z\s.'-]+$/.test(value)) {
          errorMessage = 'Full Name should only contain letters and standard characters.';
        }
        break;

      case 'phoneNumber':
        if (!value) {
          errorMessage = 'Phone Number is required.';
        } else if (!/^\d{10}$/.test(value)) {
          errorMessage = 'Phone Number must be exactly 10 digits.';
        }
        break;

      case 'email':
        // Standard RFC compliant email regex
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!value) {
          errorMessage = 'Email address is required.';
        } else if (!emailRegex.test(value)) {
          errorMessage = 'Please enter a valid email address (e.g., guest@domain.com).';
        }
        break;

      case 'address':
        if (!value) {
          errorMessage = 'Address details cannot be empty.';
        } else if (value.length < 5) {
          errorMessage = 'Please provide a complete address (minimum 5 characters).';
        }
        break;

      case 'aadharNumber':
        if (!value) {
          errorMessage = 'Aadhar Card Number is required.';
        } else if (!/^\d{12}$/.test(value)) {
          errorMessage = 'Aadhar Card Number must be exactly 12 digits.';
        }
        break;

      case 'checkInDate': {
        if (!value) {
          errorMessage = 'Check-in date is required.';
        } else {
          const selectedDate = new Date(value + 'T00:00:00');
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (isNaN(selectedDate.getTime())) {
            errorMessage = 'Invalid check-in date.';
          } else if (selectedDate < today) {
            errorMessage = 'Check-in date must be today or a future date.';
          }
        }
        break;
      }

      case 'checkOutDate': {
        if (!value) {
          errorMessage = 'Check-out date is required.';
        } else {
          const checkOut = new Date(value + 'T00:00:00');
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (isNaN(checkOut.getTime())) {
            errorMessage = 'Invalid check-out date.';
          } else if (checkOut < today) {
            errorMessage = 'Check-out date cannot be in the past.';
          } else if (this.fields.checkInDate && this.fields.checkInDate.value) {
            const checkIn = new Date(this.fields.checkInDate.value + 'T00:00:00');
            if (checkOut < checkIn) {
              errorMessage = 'Check-out date must be on or after check-in date.';
            }
          }
        }
        break;
      }

      case 'noOfAdults':
        if (!value) {
          errorMessage = 'Please specify the number of adult guests.';
        } else {
          const num = Number(value);
          if (isNaN(num) || !Number.isInteger(num) || num < 1) {
            errorMessage = 'No of Adults must be a positive number (minimum 1).';
          } else if (num > 30) {
            errorMessage = 'For group bookings above 30 adults, please contact reception desk.';
          }
        }
        break;

      case 'purposeOfVisit':
        if (!value) {
          errorMessage = 'Purpose of visit is required.';
        } else if (value.length < 3) {
          errorMessage = 'Please provide details for purpose of visit (minimum 3 characters).';
        }
        break;

      default:
        break;
    }

    if (errorMessage) {
      this.errors[name] = errorMessage;
      this.renderFieldValidation(field, false, errorMessage);
      return false;
    } else {
      delete this.errors[name];
      this.renderFieldValidation(field, true);
      return true;
    }
  }

  /**
   * Render Bootstrap validation classes and helper error text
   * @param {HTMLElement} field 
   * @param {boolean} isValid 
   * @param {string} message 
   */
  renderFieldValidation(field, isValid, message = '') {
    const parent = field.closest('.form-group, .mb-3, .col-12, .col-md-6, .col-md-4, .form-floating') || field.parentElement;
    let feedback = parent ? parent.querySelector('.invalid-feedback') : null;

    if (!feedback) {
      feedback = document.createElement('div');
      feedback.className = 'invalid-feedback';
      if (parent) {
        parent.appendChild(feedback);
      } else {
        field.after(feedback);
      }
    }

    if (isValid) {
      field.classList.remove('is-invalid');
      field.classList.add('is-valid');
      feedback.textContent = '';
      feedback.style.display = 'none';
    } else {
      field.classList.remove('is-valid');
      field.classList.add('is-invalid');
      feedback.textContent = message;
      feedback.style.display = 'block';
    }
  }

  /**
   * Validate entire form
   * @returns {boolean} True if all fields are valid
   */
  validateForm() {
    let isAllValid = true;
    const requiredKeys = [
      'fullName',
      'phoneNumber',
      'email',
      'address',
      'aadharNumber',
      'checkInDate',
      'checkOutDate',
      'noOfAdults',
      'purposeOfVisit'
    ];

    let firstInvalidField = null;

    requiredKeys.forEach((key) => {
      const field = this.fields[key];
      if (field) {
        this.touchedFields.add(key);
        const valid = this.validateField(field);
        if (!valid) {
          isAllValid = false;
          if (!firstInvalidField) {
            firstInvalidField = field;
          }
        }
      }
    });

    if (firstInvalidField) {
      firstInvalidField.focus();
    }

    return isAllValid;
  }

  /**
   * Handle form submit event
   */
  handleSubmit() {
    const isValid = this.validateForm();

    if (!isValid) {
      const errorCount = Object.keys(this.errors).length;
      this.showMessage(
        `Please correct the ${errorCount} error${errorCount > 1 ? 's' : ''} highlighted in the form before submitting.`,
        'error'
      );
      return;
    }

    // Extract form data
    const guestData = this.getFormData();

    // Persist to localStorage
    const saved = this.saveToLocalStorage(guestData);

    if (saved) {
      this.showMessage(
        `Guest Registration Successful! Reference ID: <strong>${guestData.id}</strong>. Guest details saved to registry.`,
        'success'
      );
      this.clearForm();
      this.updateGuestCountBadge();

      // Trigger optional callback or custom event
      const customEvent = new CustomEvent('guestRegistered', { detail: guestData });
      window.dispatchEvent(customEvent);
    } else {
      this.showMessage('Failed to save guest registration to local storage. Please check storage limits.', 'error');
    }
  }

  /**
   * Extract and structure guest registration record
   * @returns {Object}
   */
  getFormData() {
    const rawCheckIn = this.fields.checkInDate.value;
    const rawCheckOut = this.fields.checkOutDate.value;

    // Calculate nights stay
    let nights = 1;
    try {
      const d1 = new Date(rawCheckIn);
      const d2 = new Date(rawCheckOut);
      const diffTime = Math.abs(d2 - d1);
      nights = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
    } catch {
      nights = 1;
    }

    // Generate unique hotel booking code
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const bookingId = `SWN-${randomSuffix}`;

    return {
      id: bookingId,
      fullName: this.fields.fullName.value.trim(),
      phoneNumber: this.fields.phoneNumber.value.trim(),
      email: this.fields.email.value.trim().toLowerCase(),
      address: this.fields.address.value.trim(),
      aadharNumber: this.fields.aadharNumber.value.trim(),
      checkInDate: rawCheckIn,
      checkOutDate: rawCheckOut,
      nights: nights,
      noOfAdults: parseInt(this.fields.noOfAdults.value.trim(), 10) || 1,
      purposeOfVisit: this.fields.purposeOfVisit.value.trim(),
      registeredAt: new Date().toISOString(),
      status: 'Confirmed'
    };
  }

  /**
   * Save guest registration record into localStorage array
   * @param {Object} guestData 
   * @returns {boolean}
   */
  saveToLocalStorage(guestData) {
    return addGuest(guestData);
  }

  /**
   * Reset form fields and validation styles
   */
  clearForm() {
    this.form.reset();
    this.clearValidationStyles();
    this.setupDateConstraints();
    this.touchedFields.clear();
    this.errors = {};
  }

  /**
   * Clear is-valid and is-invalid CSS classes
   */
  clearValidationStyles() {
    const elements = this.form.querySelectorAll('.is-valid, .is-invalid');
    elements.forEach(el => {
      el.classList.remove('is-valid', 'is-invalid');
    });

    const feedbacks = this.form.querySelectorAll('.invalid-feedback');
    feedbacks.forEach(fb => {
      fb.textContent = '';
      fb.style.display = 'none';
    });
  }

  /**
   * Reusable UI message box for success or error feedback
   * @param {string} message HTML or text content
   * @param {'success'|'error'|'info'|'warning'} type Message style
   * @param {number} timeout Duration in ms to auto dismiss (default 7000ms)
   */
  showMessage(message, type = 'success', timeout = 7000) {
    if (!this.messageContainer) {
      alert(message.replace(/<[^>]+>/g, ''));
      return;
    }

    const typeConfig = {
      success: {
        alertClass: 'alert-success border-success-subtle shadow-sm',
        icon: '<i class="bi bi-check-circle-fill me-2 fs-5"></i>',
        title: 'Success'
      },
      error: {
        alertClass: 'alert-danger border-danger-subtle shadow-sm',
        icon: '<i class="bi bi-exclamation-triangle-fill me-2 fs-5"></i>',
        title: 'Attention Required'
      },
      info: {
        alertClass: 'alert-info border-info-subtle shadow-sm',
        icon: '<i class="bi bi-info-circle-fill me-2 fs-5"></i>',
        title: 'Information'
      },
      warning: {
        alertClass: 'alert-warning border-warning-subtle shadow-sm',
        icon: '<i class="bi bi-exclamation-circle-fill me-2 fs-5"></i>',
        title: 'Warning'
      }
    };

    const config = typeConfig[type] || typeConfig.info;

    this.messageContainer.className = `alert ${config.alertClass} alert-dismissible fade show d-flex align-items-center mb-4`;
    this.messageContainer.setAttribute('role', 'alert');
    this.messageContainer.innerHTML = `
      <div class="d-flex align-items-center flex-grow-1">
        ${config.icon}
        <div>
          <strong>${config.title}: </strong> ${message}
        </div>
      </div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    // Smooth scroll to message if not in view
    this.messageContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Auto dismiss timer
    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }

    if (timeout > 0) {
      this.messageTimeout = setTimeout(() => {
        this.dismissMessage();
      }, timeout);
    }
  }

  /**
   * Hide UI message box
   */
  dismissMessage() {
    if (this.messageContainer) {
      this.messageContainer.className = 'alert d-none';
      this.messageContainer.innerHTML = '';
    }
  }

  /**
   * Quick fill demo data for testing convenience
   */
  fillSampleData() {
    const today = new Date();
    const checkIn = new Date(today);
    checkIn.setDate(today.getDate() + 1);

    const checkOut = new Date(today);
    checkOut.setDate(today.getDate() + 4);

    const pad = (n) => String(n).padStart(2, '0');
    const toDateInputString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const samples = [
      {
        name: 'Aarav Patel',
        phone: '9820123456',
        email: 'aarav.patel@swansolution.com',
        address: '402, Nilgiri Heights, S.G. Highway, Ahmedabad, Gujarat 380054',
        aadhar: '784512963012',
        adults: 2,
        purpose: 'Attending Swan Solution Annual Corporate Tech Summit and leadership keynote.'
      },
      {
        name: 'Priyanka Sharma',
        phone: '9871122334',
        email: 'priyanka.s@gmail.com',
        address: 'B-12, Green Park Avenue, South Extension, New Delhi 110016',
        aadhar: '908172635412',
        adults: 3,
        purpose: 'Family vacation and leisure stay for heritage site visits.'
      },
      {
        name: 'Dr. Rohan Deshmukh',
        phone: '9845098765',
        email: 'dr.rohan@apollohospitals.org',
        address: '7th Floor, Silver Arch, Marine Drive, Mumbai 400020',
        aadhar: '564738291019',
        adults: 1,
        purpose: 'Medical Symposium speaker guest registration.'
      }
    ];

    const pick = samples[Math.floor(Math.random() * samples.length)];

    if (this.fields.fullName) this.fields.fullName.value = pick.name;
    if (this.fields.phoneNumber) this.fields.phoneNumber.value = pick.phone;
    if (this.fields.email) this.fields.email.value = pick.email;
    if (this.fields.address) this.fields.address.value = pick.address;
    if (this.fields.aadharNumber) this.fields.aadharNumber.value = pick.aadhar;
    if (this.fields.checkInDate) this.fields.checkInDate.value = toDateInputString(checkIn);
    if (this.fields.checkOutDate) this.fields.checkOutDate.value = toDateInputString(checkOut);
    if (this.fields.noOfAdults) this.fields.noOfAdults.value = pick.adults;
    if (this.fields.purposeOfVisit) this.fields.purposeOfVisit.value = pick.purpose;

    // Validate all populated fields
    this.validateForm();
    this.showMessage('Sample guest details populated for testing!', 'info', 4000);
  }

  /**
   * Update badge indicating total registered count in navbar
   */
  updateGuestCountBadge() {
    try {
      const badge = document.getElementById('navbarGuestCountBadge');
      if (badge) {
        import('./storage.js').then(({ getGuests }) => {
          const count = getGuests().length;
          badge.textContent = `${count} Registered`;
        });
      }
    } catch (e) {
      console.debug('Badge update error', e);
    }
  }
}
