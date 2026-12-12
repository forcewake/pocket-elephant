// This is the entire data set. Each row describes an invented project.
export const projects = [
  ['Flaky pipeline triage', 'Group repeated test breakages from continuous integration builds into one incident.', 'Engineering', 'active', true],
  ['Test data reset', 'Restore a clean sample database before running the browser test suite.', 'Engineering', 'active', false],
  ['Build timer', 'Show which step of the deployment pipeline takes the longest to finish.', 'Engineering', 'active', false],
  ['Release notes', 'Summarise the changes in a new software version using merged pull requests.', 'Engineering', 'active', true],
  ['Log scrubber', 'Remove secrets from server logs before they reach a debugging tool.', 'Engineering', 'active', false],
  ['Crash reports', 'Sort mobile app crashes by device type and operating system version.', 'Engineering', 'active', false],
  ['Broken link finder', 'Check the documentation for links that return missing pages.', 'Engineering', 'active', false],
  ['Accessibility checks', 'Find unlabeled buttons and missing alt text on a website.', 'Engineering', 'active', true],
  ['Package watch', 'Track outdated dependencies and suggest compatible library updates.', 'Engineering', 'active', false],
  ['Image budget', 'Compress large photographs to keep page downloads small.', 'Engineering', 'active', false],
  ['Screenshot comparison', 'Compare the old and new appearance of a page after a style change.', 'Engineering', 'inactive', true],
  ['Meeting notes', 'Record decisions from discussions and assign follow-up tasks to their owners.', 'Operations', 'active', false],
  ['Invoice matching', 'Check whether a supplier invoice has already been paid to avoid a duplicate payment.', 'Operations', 'active', false],
  ['Desk reservations', 'Book a desk near colleagues for the next office visit.', 'Operations', 'inactive', true]
]
