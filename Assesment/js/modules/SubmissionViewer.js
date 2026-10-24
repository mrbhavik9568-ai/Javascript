/**
 * SubmissionViewer Class (ES6 Module)
 * Swan Solution Pvt. Ltd. - Hotel Management System
 * 
 * Dynamically renders guest registrations table, handles search filtering by Name or Date,
 * provides record deletion, modal detail views, statistics, and CSV export.
 */

import { getGuests, deleteGuest, saveGuests } from './storage.js';

export class SubmissionViewer {
  /**
   * @param {Object} selectors DOM Element selectors
   */
  constructor(selectors = {}) {
    this.tableBody = document.querySelector(selectors.tableBodyId || '#submissionsTableBody');
    this.emptyState = document.querySelector(selectors.emptyStateId || '#noDataAlert');
    this.tableCard = document.querySelector(selectors.tableCardId || '#submissionsTableContainer');
    this.searchInput = document.querySelector(selectors.searchInputId || '#searchGuestInput');
    this.dateFilter = document.querySelector(selectors.dateFilterId || '#filterByDateInput');
    this.clearFilterBtn = document.querySelector(selectors.clearFilterBtnId || '#clearFilterBtn');
    this.recordCountBadge = document.querySelector(selectors.recordCountBadgeId || '#recordsCountBadge');
    this.statsContainer = document.querySelector(selectors.statsContainerId || '#statsOverviewContainer');
    this.toastContainer = document.querySelector(selectors.toastContainerId || '#viewerAlertContainer');

    this.allGuests = [];
    this.filteredGuests = [];
    this.revealedAadhars = new Set();

    this.init();
  }

  /**
   * Initialize viewer, bind events, and render initial records
   */
  init() {
    this.loadData();
    this.bindEvents();
    this.render();
  }

  /**
   * Read records from localStorage using storage utility module
   */
  loadData() {
    this.allGuests = getGuests();
    this.filteredGuests = [...this.allGuests];
  }

  /**
   * Event delegation and filter listeners
   */
  bindEvents() {
    // 1. Live search filter by Name / Email / Booking ID
    if (this.searchInput) {
      this.searchInput.addEventListener('input', () => this.applyFilters());
    }

    // 2. Date filter (Check-in or Check-out date)
    if (this.dateFilter) {
      this.dateFilter.addEventListener('change', () => this.applyFilters());
    }

    // 3. Clear all filters button
    if (this.clearFilterBtn) {
      this.clearFilterBtn.addEventListener('click', () => this.resetFilters());
    }

    // 4. Delegated clicks inside table container (Delete, View Modal, Toggle Aadhar Mask)
    if (this.tableBody) {
      this.tableBody.addEventListener('click', (event) => {
        const target = event.target;

        // Delete button
        const deleteBtn = target.closest('[data-action="delete-guest"]');
        if (deleteBtn) {
          const guestId = deleteBtn.dataset.id;
          this.handleDeleteClick(guestId);
          return;
        }

        // View details modal button
        const viewBtn = target.closest('[data-action="view-guest"]');
        if (viewBtn) {
          const guestId = viewBtn.dataset.id;
          this.openDetailsModal(guestId);
          return;
        }

        // Toggle Aadhar reveal
        const toggleAadharBtn = target.closest('[data-action="toggle-aadhar"]');
        if (toggleAadharBtn) {
          const guestId = toggleAadharBtn.dataset.id;
          this.toggleAadharMask(guestId);
          return;
        }
      });
    }

    // 5. Global Action buttons (Export CSV, Seed Sample Data, Print)
    document.addEventListener('click', (event) => {
      const exportBtn = event.target.closest('[data-action="export-csv"]');
      if (exportBtn) {
        event.preventDefault();
        this.exportToCSV();
      }

      const seedBtn = event.target.closest('[data-action="seed-sample-data"]');
      if (seedBtn) {
        event.preventDefault();
        this.seedSampleRecords();
      }

      const printBtn = event.target.closest('[data-action="print-table"]');
      if (printBtn) {
        event.preventDefault();
        window.print();
      }
    });

    // 6. Listen for storage sync across browser tabs/windows
    window.addEventListener('storage', (event) => {
      if (event.key === 'swan_hotel_guests_records') {
        this.loadData();
        this.applyFilters();
      }
    });
  }

  /**
   * Filter submissions dynamically by Name and/or Date
   */
  applyFilters() {
    const searchTerm = this.searchInput ? this.searchInput.value.trim().toLowerCase() : '';
    const selectedDate = this.dateFilter ? this.dateFilter.value.trim() : '';

    this.filteredGuests = this.allGuests.filter((guest) => {
      // Text match (Name, Booking ID, Phone, Email)
      let matchesText = true;
      if (searchTerm) {
        const nameMatch = guest.fullName && guest.fullName.toLowerCase().includes(searchTerm);
        const idMatch = guest.id && guest.id.toLowerCase().includes(searchTerm);
        const emailMatch = guest.email && guest.email.toLowerCase().includes(searchTerm);
        const phoneMatch = guest.phoneNumber && guest.phoneNumber.includes(searchTerm);
        matchesText = nameMatch || idMatch || emailMatch || phoneMatch;
      }

      // Date match (matches either check-in or check-out date)
      let matchesDate = true;
      if (selectedDate) {
        matchesDate = guest.checkInDate === selectedDate || guest.checkOutDate === selectedDate;
      }

      return matchesText && matchesDate;
    });

    this.render();
  }

  /**
   * Reset all search inputs and show full list
   */
  resetFilters() {
    if (this.searchInput) this.searchInput.value = '';
    if (this.dateFilter) this.dateFilter.value = '';
    this.filteredGuests = [...this.allGuests];
    this.render();
  }

  /**
   * Master render method: updates table, empty state, counters and metrics
   */
  render() {
    this.renderStats();
    this.updateRecordCountBadge();

    if (!this.tableBody) return;

    if (this.filteredGuests.length === 0) {
      // Show "No data found" message
      this.tableBody.innerHTML = '';
      if (this.tableCard) this.tableCard.classList.add('d-none');
      if (this.emptyState) {
        this.emptyState.classList.remove('d-none');
        this.renderEmptyStateContent();
      }
    } else {
      // Show table, hide empty message
      if (this.emptyState) this.emptyState.classList.add('d-none');
      if (this.tableCard) this.tableCard.classList.remove('d-none');
      this.renderTableRows(this.filteredGuests);
    }
  }

  /**
   * Render dynamic HTML table rows
   * @param {Array<Object>} list 
   */
  renderTableRows(list) {
    this.tableBody.innerHTML = list
      .map((guest, index) => {
        const isRevealed = this.revealedAadhars.has(guest.id);
        const maskedAadhar = this.formatAadhar(guest.aadharNumber, isRevealed);

        const checkInFormatted = this.formatDateDisplay(guest.checkInDate);
        const checkOutFormatted = this.formatDateDisplay(guest.checkOutDate);

        return `
          <tr class="align-middle">
            <td class="text-center fw-medium text-muted">${index + 1}</td>
            <td>
              <div class="d-flex align-items-center">
                <div class="avatar-sm rounded-circle bg-primary-subtle text-primary fw-bold me-2 d-flex align-items-center justify-content-center" style="width: 38px; height: 38px; font-size: 0.9rem;">
                  ${this.getInitials(guest.fullName)}
                </div>
                <div>
                  <div class="fw-semibold text-dark">${this.escapeHtml(guest.fullName)}</div>
                  <small class="badge bg-light text-secondary border font-monospace">${guest.id || 'N/A'}</small>
                </div>
              </div>
            </td>
            <td>
              <div class="d-flex flex-column small">
                <span class="text-dark"><i class="bi bi-telephone text-muted me-1"></i> ${this.escapeHtml(guest.phoneNumber)}</span>
                <span class="text-secondary text-truncate" style="max-width: 180px;"><i class="bi bi-envelope text-muted me-1"></i> ${this.escapeHtml(guest.email)}</span>
              </div>
            </td>
            <td>
              <div class="d-flex align-items-center">
                <code class="me-2 text-dark font-monospace">${maskedAadhar}</code>
                <button type="button" class="btn btn-sm btn-link p-0 text-muted" data-action="toggle-aadhar" data-id="${guest.id}" title="${isRevealed ? 'Hide Aadhar' : 'Show Aadhar'}">
                  <i class="bi ${isRevealed ? 'bi-eye-slash' : 'bi-eye'}"></i>
                </button>
              </div>
            </td>
            <td>
              <div class="small">
                <div class="fw-medium text-dark"><i class="bi bi-calendar-check text-success me-1"></i> In: ${checkInFormatted}</div>
                <div class="text-secondary"><i class="bi bi-calendar-x text-danger me-1"></i> Out: ${checkOutFormatted}</div>
                <span class="badge bg-secondary-subtle text-secondary-emphasis rounded-pill mt-1">
                  ${guest.nights || 1} Night${(guest.nights || 1) > 1 ? 's' : ''}
                </span>
              </div>
            </td>
            <td class="text-center">
              <span class="badge bg-primary-subtle text-primary-emphasis px-2 py-1 rounded-pill">
                <i class="bi bi-people-fill me-1"></i> ${guest.noOfAdults || 1}
              </span>
            </td>
            <td>
              <p class="mb-0 small text-secondary text-truncate" style="max-width: 160px;" title="${this.escapeHtml(guest.purposeOfVisit)}">
                ${this.escapeHtml(guest.purposeOfVisit)}
              </p>
            </td>
            <td class="text-end text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="view-guest" data-id="${guest.id}" title="View Complete Dossier">
                <i class="bi bi-eye-fill"></i> View
              </button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete-guest" data-id="${guest.id}" title="Delete Record">
                <i class="bi bi-trash-fill"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  /**
   * Render custom "No data found" alert container with clear actions
   */
  renderEmptyStateContent() {
    if (!this.emptyState) return;

    const hasFilters = (this.searchInput && this.searchInput.value) || (this.dateFilter && this.dateFilter.value);
    const hasAnyRecords = this.allGuests.length > 0;

    let title = 'No Data Found';
    let subtitle = '';
    let actionButtons = '';

    if (hasFilters && hasAnyRecords) {
      subtitle = 'No guest registrations match your current search or date filter.';
      actionButtons = `
        <button class="btn btn-outline-secondary mt-3 me-2" id="emptyStateResetBtn">
          <i class="bi bi-arrow-counterclockwise me-1"></i> Reset Search Filters
        </button>
      `;
    } else {
      subtitle = 'The guest registry is currently empty. Eliminate paper logs by registering your first guest.';
      actionButtons = `
        <a href="index.html" class="btn btn-primary mt-3 me-2">
          <i class="bi bi-person-plus-fill me-1"></i> Register New Guest
        </a>
        <button class="btn btn-outline-primary mt-3" data-action="seed-sample-data">
          <i class="bi bi-magic me-1"></i> Load Demo Registrations
        </button>
      `;
    }

    this.emptyState.innerHTML = `
      <div class="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
        <div class="empty-state-icon mx-auto mb-3">
          <i class="bi bi-folder-x display-4 text-warning"></i>
        </div>
        <h4 class="fw-bold text-dark mb-2">${title}</h4>
        <p class="text-muted mb-0 max-w-md mx-auto" style="max-width: 480px;">${subtitle}</p>
        <div class="mt-2">
          ${actionButtons}
        </div>
      </div>
    `;

    const resetBtn = this.emptyState.querySelector('#emptyStateResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetFilters());
    }
  }

  /**
   * Handle deleting a record
   * @param {string} guestId 
   */
  handleDeleteClick(guestId) {
    const guest = this.allGuests.find(g => g.id === guestId);
    const guestName = guest ? guest.fullName : 'this guest';

    const confirmed = window.confirm(`Are you sure you want to delete the registration for "${guestName}" (${guestId})?\nThis action cannot be undone.`);
    if (!confirmed) return;

    this.deleteRecord(guestId);
  }

  /**
   * Delete record from localStorage and refresh UI
   * @param {string} guestId 
   */
  deleteRecord(guestId) {
    const success = deleteGuest(guestId);
    if (success) {
      this.loadData();
      this.applyFilters();
      this.showToast(`Registration <strong>${guestId}</strong> was successfully removed.`, 'success');
    } else {
      this.showToast(`Failed to delete record ${guestId}.`, 'error');
    }
  }

  /**
   * Format Aadhar number with masking (•••• •••• 1234)
   * @param {string} aadhar 
   * @param {boolean} isRevealed 
   * @returns {string}
   */
  formatAadhar(aadhar, isRevealed) {
    if (!aadhar || aadhar.length !== 12) return aadhar || '—';
    if (isRevealed) {
      return `${aadhar.slice(0, 4)} ${aadhar.slice(4, 8)} ${aadhar.slice(8, 12)}`;
    }
    return `•••• •••• ${aadhar.slice(8, 12)}`;
  }

  /**
   * Toggle visibility of masked Aadhar
   * @param {string} guestId 
   */
  toggleAadharMask(guestId) {
    if (this.revealedAadhars.has(guestId)) {
      this.revealedAadhars.delete(guestId);
    } else {
      this.revealedAadhars.add(guestId);
    }
    this.render();
  }

  /**
   * Format ISO date string into readable format (e.g. 24 Oct 2026)
   * @param {string} dateString 
   * @returns {string}
   */
  formatDateDisplay(dateString) {
    if (!dateString) return '—';
    try {
      const d = new Date(dateString + 'T00:00:00');
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateString;
    }
  }

  /**
   * Generate 2-letter initials for avatar badge
   * @param {string} name 
   * @returns {string}
   */
  getInitials(name) {
    if (!name) return 'G';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /**
   * Render top stats cards
   */
  renderStats() {
    if (!this.statsContainer) return;

    const totalRegistrations = this.allGuests.length;
    let totalAdults = 0;
    let totalNights = 0;

    const todayStr = new Date().toISOString().split('T')[0];
    let upcomingStays = 0;

    this.allGuests.forEach((g) => {
      totalAdults += parseInt(g.noOfAdults, 10) || 1;
      totalNights += parseInt(g.nights, 10) || 1;
      if (g.checkInDate >= todayStr) {
        upcomingStays++;
      }
    });

    const statCards = [
      {
        label: 'Total Guests Registered',
        value: totalRegistrations,
        icon: 'bi-people',
        color: 'primary'
      },
      {
        label: 'Upcoming Check-ins',
        value: upcomingStays,
        icon: 'bi-calendar-event',
        color: 'success'
      },
      {
        label: 'Total Adult Guests',
        value: totalAdults,
        icon: 'bi-person-check',
        color: 'info'
      },
      {
        label: 'Total Room Nights',
        value: totalNights,
        icon: 'bi-moon-stars',
        color: 'warning'
      }
    ];

    this.statsContainer.innerHTML = statCards
      .map(
        (card) => `
        <div class="col-6 col-lg-3">
          <div class="card border-0 shadow-sm rounded-4 stat-card p-3">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="text-muted small fw-medium text-truncate">${card.label}</span>
              <div class="stat-icon-wrapper rounded-3 bg-${card.color}-subtle text-${card.color} p-2">
                <i class="bi ${card.icon} fs-5"></i>
              </div>
            </div>
            <div class="fs-3 fw-bold text-dark">${card.value}</div>
          </div>
        </div>
      `
      )
      .join('');
  }

  /**
   * Update count badge
   */
  updateRecordCountBadge() {
    if (this.recordCountBadge) {
      this.recordCountBadge.textContent = `${this.filteredGuests.length} of ${this.allGuests.length}`;
    }

    const navBadge = document.getElementById('navbarGuestCountBadge');
    if (navBadge) {
      navBadge.textContent = `${this.allGuests.length} Registered`;
    }
  }

  /**
   * Open full guest details modal
   * @param {string} guestId 
   */
  openDetailsModal(guestId) {
    const guest = this.allGuests.find(g => g.id === guestId);
    if (!guest) return;

    let modalEl = document.getElementById('guestDetailsModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'guestDetailsModal';
      modalEl.className = 'modal fade';
      modalEl.tabIndex = -1;
      modalEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(modalEl);
    }

    const checkIn = this.formatDateDisplay(guest.checkInDate);
    const checkOut = this.formatDateDisplay(guest.checkOutDate);
    const regDate = guest.registeredAt ? new Date(guest.registeredAt).toLocaleString() : 'N/A';

    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
          <div class="modal-header bg-dark text-white border-0 py-3 px-4">
            <div class="d-flex align-items-center">
              <div class="avatar-md rounded-circle bg-warning text-dark fw-bold me-3 d-flex align-items-center justify-content-center" style="width: 44px; height: 44px;">
                ${this.getInitials(guest.fullName)}
              </div>
              <div>
                <h5 class="modal-title fw-bold mb-0">${this.escapeHtml(guest.fullName)}</h5>
                <small class="text-warning font-monospace">${guest.id} • Swan Grand Hotel</small>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body p-4 bg-light">
            <div class="row g-3">
              <div class="col-md-6">
                <div class="p-3 bg-white rounded-3 shadow-sm h-100">
                  <div class="text-muted small mb-1"><i class="bi bi-telephone text-primary me-1"></i> Phone Number</div>
                  <div class="fw-semibold text-dark fs-6">${this.escapeHtml(guest.phoneNumber)}</div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="p-3 bg-white rounded-3 shadow-sm h-100">
                  <div class="text-muted small mb-1"><i class="bi bi-envelope text-primary me-1"></i> Email Address</div>
                  <div class="fw-semibold text-dark fs-6">${this.escapeHtml(guest.email)}</div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="p-3 bg-white rounded-3 shadow-sm h-100">
                  <div class="text-muted small mb-1"><i class="bi bi-card-text text-primary me-1"></i> Aadhar UIDAI Number</div>
                  <div class="fw-semibold font-monospace text-dark fs-6">${this.formatAadhar(guest.aadharNumber, true)}</div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="p-3 bg-white rounded-3 shadow-sm h-100">
                  <div class="text-muted small mb-1"><i class="bi bi-people text-primary me-1"></i> Number of Adults</div>
                  <div class="fw-semibold text-dark fs-6">${guest.noOfAdults || 1} Adult Guest${(guest.noOfAdults || 1) > 1 ? 's' : ''}</div>
                </div>
              </div>
              <div class="col-12">
                <div class="p-3 bg-white rounded-3 shadow-sm">
                  <div class="text-muted small mb-1"><i class="bi bi-calendar-range text-primary me-1"></i> Stay Schedule</div>
                  <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div>
                      <span class="badge bg-success-subtle text-success me-1">Check-in:</span>
                      <strong class="text-dark">${checkIn}</strong>
                    </div>
                    <div>
                      <span class="badge bg-danger-subtle text-danger me-1">Check-out:</span>
                      <strong class="text-dark">${checkOut}</strong>
                    </div>
                    <div>
                      <span class="badge bg-primary text-white">${guest.nights || 1} Total Night(s)</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="col-12">
                <div class="p-3 bg-white rounded-3 shadow-sm">
                  <div class="text-muted small mb-1"><i class="bi bi-geo-alt text-primary me-1"></i> Residential Address</div>
                  <p class="mb-0 text-dark">${this.escapeHtml(guest.address)}</p>
                </div>
              </div>
              <div class="col-12">
                <div class="p-3 bg-white rounded-3 shadow-sm">
                  <div class="text-muted small mb-1"><i class="bi bi-chat-left-text text-primary me-1"></i> Purpose of Visit</div>
                  <p class="mb-0 text-dark">${this.escapeHtml(guest.purposeOfVisit)}</p>
                </div>
              </div>
              <div class="col-12">
                <div class="small text-muted text-end">
                  Registration recorded: <code>${regDate}</code>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer bg-white border-0 py-3 px-4">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
            <button type="button" class="btn btn-danger" onclick="document.querySelector('#guestDetailsModal [data-modal-delete]').click()">
              <i class="bi bi-trash me-1"></i> Delete Guest
            </button>
            <button type="button" class="d-none" data-modal-delete data-id="${guest.id}"></button>
          </div>
        </div>
      </div>
    `;

    // Handle delete from within modal
    const hiddenDel = modalEl.querySelector('[data-modal-delete]');
    if (hiddenDel) {
      hiddenDel.onclick = () => {
        const bsModal = bootstrap.Modal.getInstance(modalEl);
        if (bsModal) bsModal.hide();
        this.handleDeleteClick(guest.id);
      };
    }

    const modalInstance = new bootstrap.Modal(modalEl);
    modalInstance.show();
  }

  /**
   * Export registered guests to a CSV spreadsheet
   */
  exportToCSV() {
    if (this.allGuests.length === 0) {
      alert('No guest submissions to export.');
      return;
    }

    const headers = [
      'Booking ID',
      'Full Name',
      'Phone Number',
      'Email Address',
      'Aadhar Number',
      'Check In Date',
      'Check Out Date',
      'Total Nights',
      'Adults',
      'Address',
      'Purpose of Visit',
      'Registration Date'
    ];

    const rows = this.allGuests.map((g) => [
      `"${g.id || ''}"`,
      `"${(g.fullName || '').replace(/"/g, '""')}"`,
      `"${g.phoneNumber || ''}"`,
      `"${g.email || ''}"`,
      `"${g.aadharNumber || ''}"`,
      `"${g.checkInDate || ''}"`,
      `"${g.checkOutDate || ''}"`,
      g.nights || 1,
      g.noOfAdults || 1,
      `"${(g.address || '').replace(/"/g, '""')}"`,
      `"${(g.purposeOfVisit || '').replace(/"/g, '""')}"`,
      `"${g.registeredAt || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Swan_Hotel_Guest_Registrations_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    this.showToast('Guest register exported to CSV file successfully!', 'success');
  }

  /**
   * Seed standard mock data for quick testing and demonstration
   */
  seedSampleRecords() {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const addDays = (d, count) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() + count);
      return fmt(copy);
    };

    const mockData = [
      {
        id: 'SWN-41829',
        fullName: 'Vikramaditya Roy',
        phoneNumber: '9820011223',
        email: 'vikram.roy@swansolution.com',
        address: 'Villa 14, Royal Palm Estates, Whitefield, Bengaluru, Karnataka 560066',
        aadharNumber: '674512908831',
        checkInDate: fmt(today),
        checkOutDate: addDays(today, 3),
        nights: 3,
        noOfAdults: 2,
        purposeOfVisit: 'Attending Swan Solution Board of Directors quarterly conclave.',
        registeredAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        status: 'Confirmed'
      },
      {
        id: 'SWN-59302',
        fullName: 'Ananya Mehra',
        phoneNumber: '9988776655',
        email: 'ananya.mehra@gmail.com',
        address: 'Flat 801, Sea Breeze Apartments, Bandra West, Mumbai 400050',
        aadharNumber: '453289012345',
        checkInDate: addDays(today, 2),
        checkOutDate: addDays(today, 6),
        nights: 4,
        noOfAdults: 3,
        purposeOfVisit: 'Family leisure vacation and architectural photography tour.',
        registeredAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        status: 'Confirmed'
      },
      {
        id: 'SWN-72941',
        fullName: 'Captain Rajeshwar Rao',
        phoneNumber: '9848012345',
        email: 'rajeshwar.rao@defence.gov.in',
        address: 'Bungalow 4, Defence Officers Colony, Secunderabad, Telangana 500009',
        aadharNumber: '890123456789',
        checkInDate: addDays(today, 5),
        checkOutDate: addDays(today, 7),
        nights: 2,
        noOfAdults: 1,
        purposeOfVisit: 'Official diplomatic meeting and national defense aerospace delegation.',
        registeredAt: new Date(Date.now() - 3600000 * 48).toISOString(),
        status: 'Confirmed'
      }
    ];

    saveGuests(mockData);
    this.loadData();
    this.applyFilters();
    this.showToast('Sample hotel guest data loaded successfully!', 'success');
  }

  /**
   * Display toast/alert notification
   * @param {string} message 
   * @param {string} type 
   */
  showToast(message, type = 'success') {
    if (!this.toastContainer) {
      alert(message.replace(/<[^>]+>/g, ''));
      return;
    }

    const alertClass = type === 'success' ? 'alert-success border-success' : 'alert-danger border-danger';
    const icon = type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-octagon-fill';

    const alertDiv = document.createElement('div');
    alertDiv.className = `alert ${alertClass} alert-dismissible fade show shadow-sm d-flex align-items-center mb-3`;
    alertDiv.innerHTML = `
      <i class="bi ${icon} me-2 fs-5"></i>
      <div class="flex-grow-1">${message}</div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;

    this.toastContainer.appendChild(alertDiv);
    setTimeout(() => {
      alertDiv.classList.remove('show');
      setTimeout(() => alertDiv.remove(), 250);
    }, 4500);
  }

  /**
   * Safe HTML string escaping
   * @param {string} str 
   * @returns {string}
   */
  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
