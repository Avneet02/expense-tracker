// =========================================================
// Expense Tracker
// The idea: we keep every expense in one array (a list) called "expenses".
// Whenever it changes, we (1) save it to the browser and (2) redraw the page from it.
// =========================================================

// ----- 1. Find the parts of the page we need -----
const form = document.getElementById("expense-form");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const dateInput = document.getElementById("date");
const categoryInput = document.getElementById("category");

const list = document.getElementById("expense-list");
const emptyMessage = document.getElementById("empty-message");
const totalText = document.getElementById("total");
const countText = document.getElementById("count");
const filterSelect = document.getElementById("filter");
const clearAllButton = document.getElementById("clear-all");
const breakdownCard = document.getElementById("breakdown-card");
const breakdownList = document.getElementById("breakdown");

// The name our data is saved under in the browser
const STORAGE_KEY = "expenses";

// One emoji per category, shown next to each expense
const ICONS = {
  Food: "🍔",
  Transport: "🚌",
  Shopping: "🛍️",
  Bills: "💡",
  Health: "💊",
  Entertainment: "🎬",
  Other: "📦"
};

// ----- 2. Load saved expenses (or start with an empty list) -----
// localStorage only stores text, so we saved the array as JSON text
// and JSON.parse turns it back into a real array.
function loadExpenses() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (error) {
    return [];   // if anything goes wrong (e.g. storage blocked), start fresh
  }
}

function saveExpenses() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  } catch (error) {
    // storage can be blocked in private windows; the app still works until refresh
  }
}

let expenses = loadExpenses();   // "let" because this list will change

// ----- 3. Small helpers -----

// Formats 1234.5 as "₹1,234.50" (Indian number style)
function formatMoney(amount) {
  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  });
}

// Formats "2026-12-06" as "6 Dec 2026"
function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

// Today's date as "YYYY-MM-DD", the format a date input expects
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

// A unique id for each expense, so we know which one to delete
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ----- 4. Draw everything on the page from the "expenses" array -----
function render() {
  const filter = filterSelect.value;

  // Only the expenses matching the filter ("All" shows everything)
  const visible = expenses.filter(function (e) {
    return filter === "All" || e.category === filter;
  });

  // Newest date first
  visible.sort(function (a, b) {
    return b.date.localeCompare(a.date);
  });

  // Empty the list, then add one <li> per expense
  list.innerHTML = "";
  visible.forEach(function (expense) {
    list.appendChild(createExpenseItem(expense));
  });

  // Total of the visible expenses: reduce() adds them up one by one
  const total = visible.reduce(function (sum, e) {
    return sum + e.amount;
  }, 0);

  totalText.textContent = formatMoney(total);
  countText.textContent =
    visible.length + (visible.length === 1 ? " expense" : " expenses") +
    (filter === "All" ? "" : " in " + filter);

  // Show the right message when the list is empty
  emptyMessage.hidden = visible.length > 0;
  emptyMessage.textContent = expenses.length === 0
    ? "No expenses yet. Add your first one above."
    : "No " + filter + " expenses yet.";

  clearAllButton.hidden = expenses.length === 0;

  renderBreakdown();
}

// Builds one expense row. We use textContent (not innerHTML) for anything
// the user typed, so typing "<b>hi</b>" shows as text instead of becoming HTML.
function createExpenseItem(expense) {
  const li = document.createElement("li");
  li.className = "expense-item";

  const icon = document.createElement("span");
  icon.className = "expense-icon";
  icon.textContent = ICONS[expense.category] || "📦";

  const info = document.createElement("div");
  info.className = "expense-info";

  const title = document.createElement("p");
  title.className = "expense-title";
  title.textContent = expense.description;

  const meta = document.createElement("p");
  meta.className = "expense-meta";
  meta.textContent = expense.category + " · " + formatDate(expense.date);

  info.append(title, meta);

  const amount = document.createElement("span");
  amount.className = "expense-amount";
  amount.textContent = formatMoney(expense.amount);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-btn";
  deleteButton.type = "button";
  deleteButton.textContent = "✕";
  deleteButton.setAttribute("aria-label", "Delete " + expense.description);
  deleteButton.addEventListener("click", function () {
    deleteExpense(expense.id, li);
  });

  li.append(icon, info, amount, deleteButton);
  return li;
}

// One bar per category, its width showing that category's share of all spending
function renderBreakdown() {
  breakdownList.innerHTML = "";
  breakdownCard.hidden = expenses.length === 0;
  if (expenses.length === 0) return;

  // Add up each category: { Food: 500, Transport: 120, ... }
  const totals = {};
  expenses.forEach(function (e) {
    totals[e.category] = (totals[e.category] || 0) + e.amount;
  });

  const grandTotal = expenses.reduce(function (sum, e) { return sum + e.amount; }, 0);

  // Biggest category first
  Object.entries(totals)
    .sort(function (a, b) { return b[1] - a[1]; })
    .forEach(function ([category, amount]) {
      const percent = Math.round((amount / grandTotal) * 100);

      const li = document.createElement("li");
      li.className = "breakdown-row";

      const label = document.createElement("div");
      label.className = "breakdown-label";
      label.innerHTML = "<span></span><span></span>";
      label.children[0].textContent = (ICONS[category] || "") + " " + category;
      label.children[1].textContent = formatMoney(amount) + " · " + percent + "%";

      const track = document.createElement("div");
      track.className = "breakdown-track";
      const bar = document.createElement("div");
      bar.className = "breakdown-bar";
      track.appendChild(bar);

      li.append(label, track);
      breakdownList.appendChild(li);

      // Start the bar at 0 and grow it on the next frame, so the width animates
      requestAnimationFrame(function () {
        bar.style.width = percent + "%";
      });
    });
}

// ----- 5. Actions: add, delete, clear -----
form.addEventListener("submit", function (event) {
  event.preventDefault();   // stop the page reloading

  const amount = Number(amountInput.value);
  const description = descriptionInput.value.trim();   // trim() removes extra spaces

  if (!description || !(amount > 0)) return;   // extra safety check

  expenses.push({
    id: makeId(),
    description: description,
    amount: amount,
    date: dateInput.value,
    category: categoryInput.value
  });

  saveExpenses();
  render();

  // Clear the boxes for the next expense, but keep the date and category
  form.reset();
  dateInput.value = today();
  descriptionInput.focus();
});

function deleteExpense(id, li) {
  // Play the slide-out animation first, then remove it for real
  li.classList.add("removing");
  setTimeout(function () {
    expenses = expenses.filter(function (e) { return e.id !== id; });
    saveExpenses();
    render();
  }, 250);
}

clearAllButton.addEventListener("click", function () {
  if (confirm("Delete all expenses? This can't be undone.")) {
    expenses = [];
    saveExpenses();
    render();
  }
});

// Redraw whenever the filter dropdown changes
filterSelect.addEventListener("change", render);

// ----- 6. Start the app -----
dateInput.value = today();
render();
