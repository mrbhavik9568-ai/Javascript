/**
 * Main Application Script for Guest Submissions Viewer (view.html)
 * Module: JavaScript Essentials and Advanced
 * Swan Solution Pvt. Ltd.
 */

import { SubmissionViewer } from './modules/SubmissionViewer.js';

document.addEventListener('DOMContentLoaded', () => {
  // Initialize SubmissionViewer
  const viewer = new SubmissionViewer({
    tableBodyId: '#submissionsTableBody',
    emptyStateId: '#noDataAlert',
    tableCardId: '#submissionsTableContainer',
    searchInputId: '#searchGuestInput',
    dateFilterId: '#filterByDateInput',
    clearFilterBtnId: '#clearFilterBtn',
    recordCountBadgeId: '#recordsCountBadge',
    statsContainerId: '#statsOverviewContainer',
    toastContainerId: '#viewerAlertContainer'
  });

  // Expose to window for testing / console inspection
  window.submissionViewer = viewer;
});
