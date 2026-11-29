/**
 * Friendly names for the user-activity log. Keys are the operation names passed to `run()` /
 * `guard()` in src/lib/actions/*; anything not listed falls back to a humanised form.
 * Client-safe (no server imports) so the table can render labels directly.
 */
export type ActivityStatus = "ok" | "error";

export type ActivityModule =
  | "Account"
  | "Transactions"
  | "Bills"
  | "Credit cards"
  | "Loans"
  | "Committee"
  | "Savings"
  | "Categories"
  | "Settings"
  | "Documents"
  | "Reminders"
  | "Other";

const LABEL: Record<string, string> = {
  signIn: "Signed in",
  signUp: "Created the account",
  signOut: "Signed out",
  requestPasswordReset: "Requested a password reset",
  createTransaction: "Added a transaction",
  updateTransaction: "Updated a transaction",
  deleteTransaction: "Deleted a transaction",
  createBill: "Added a bill",
  updateBill: "Updated a bill",
  deleteBill: "Deleted a bill",
  payBill: "Marked a bill paid",
  unpayBill: "Marked a bill unpaid",
  copyBillsToNextMonth: "Copied bills to next month",
  createCard: "Added a credit card",
  updateCard: "Updated a credit card",
  deleteCard: "Deleted a credit card",
  setCardActive: "Changed a card's status",
  createStatement: "Added a card statement",
  updateStatement: "Updated a card statement",
  deleteStatement: "Deleted a card statement",
  createCardPayment: "Recorded a card payment",
  deleteCardPayment: "Deleted a card payment",
  createLoan: "Added a loan",
  updateLoan: "Updated a loan",
  deleteLoan: "Deleted a loan",
  setLoanStatus: "Changed a loan's status",
  payInstallment: "Paid an installment",
  unpayInstallment: "Undid an installment payment",
  settleLoanEarly: "Settled a loan early",
  recordPersonalPayment: "Recorded a friend-loan payment",
  createCommittee: "Added a committee",
  updateCommittee: "Updated a committee",
  deleteCommittee: "Deleted a committee",
  setCommitteeStatus: "Changed a committee's status",
  payCommitteePayment: "Marked a committee payment paid",
  unpayCommitteePayment: "Marked a committee payment unpaid",
  createGoal: "Added a savings goal",
  updateGoal: "Updated a savings goal",
  deleteGoal: "Deleted a savings goal",
  setGoalStatus: "Changed a goal's status",
  addContribution: "Added a savings deposit",
  deleteContribution: "Deleted a savings deposit",
  createCategory: "Added a category",
  deleteCategory: "Deleted a category",
  updateProfileSettings: "Updated profile settings",
  savePaymentAlert: "Changed a payment email alert",
  createUploadTarget: "Started a document upload",
  confirmDocument: "Uploaded a document",
  deleteDocument: "Deleted a document",
};

/** Read-only helpers that are not worth a log line. */
export const UNLOGGED_OPERATIONS = new Set([
  "countCardTransactions",
  "countCommitteeTransactions",
  "countGoalTransactions",
  "countLoanTransactions",
  "fetchReminders",
]);

export function activityLabel(operation: string): string {
  const known = LABEL[operation];
  if (known) return known;
  // createFooBar → "Create foo bar"
  const words = operation.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function activityModule(operation: string): ActivityModule {
  if (/^(signIn|signUp|signOut|requestPasswordReset)$/.test(operation))
    return "Account";
  if (/Transaction/.test(operation)) return "Transactions";
  if (/Bill/.test(operation)) return "Bills";
  if (/Card|Statement/.test(operation)) return "Credit cards";
  if (/Loan|Installment|PersonalPayment/.test(operation)) return "Loans";
  if (/Committee/.test(operation)) return "Committee";
  if (/Goal|Contribution/.test(operation)) return "Savings";
  if (/Category/.test(operation)) return "Categories";
  if (/Profile|PaymentAlert/.test(operation)) return "Settings";
  if (/Document|Upload/.test(operation)) return "Documents";
  if (/Reminder/.test(operation)) return "Reminders";
  return "Other";
}
