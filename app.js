const form = document.getElementById('transaction-form');
const transactionsBody = document.getElementById('transactions-body');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');
const netBalanceEl = document.getElementById('net-balance');
const exportCsvBtn = document.getElementById('export-csv');
const exportJsonBtn = document.getElementById('export-json');
const clearAllBtn = document.getElementById('clear-all');
const categoryChartCanvas = document.getElementById('category-chart');
const trendChartCanvas = document.getElementById('trend-chart');

let transactions = JSON.parse(localStorage.getItem('financeTransactions') || '[]');
let categoryChart = null;
let trendChart = null;

function saveTransactions() {
  localStorage.setItem('financeTransactions', JSON.stringify(transactions));
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    currencyDisplay: 'narrowSymbol'
  }).format(value);
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderSummary() {
  const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const net = income - expense;

  totalIncomeEl.textContent = formatCurrency(income);
  totalExpenseEl.textContent = formatCurrency(expense);
  netBalanceEl.textContent = formatCurrency(net);
}

function renderTransactions() {
  transactionsBody.innerHTML = transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map(tx => {
    return `
      <tr>
        <td>${formatDate(tx.date)}</td>
        <td>${tx.type}</td>
        <td>${tx.category}</td>
        <td>${formatCurrency(tx.amount)}</td>
        <td>${tx.notes ?? ''}</td>
      </tr>
    `;
  }).join('');
}

function buildCategoryData() {
  const categoryMap = new Map();
  transactions.filter(t => t.type === 'expense').forEach(tx => {
    const value = categoryMap.get(tx.category) || 0;
    categoryMap.set(tx.category, value + tx.amount);
  });
  return {
    labels: Array.from(categoryMap.keys()),
    values: Array.from(categoryMap.values())
  };
}

function buildTrendData() {
  const monthlyMap = new Map();
  transactions.forEach(tx => {
    const date = new Date(tx.date);
    const key = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2, '0')}`;
    const previous = monthlyMap.get(key) || { income: 0, expense: 0 };
    if (tx.type === 'income') previous.income += tx.amount;
    else previous.expense += tx.amount;
    monthlyMap.set(key, previous);
  });
  const sortedKeys = Array.from(monthlyMap.keys()).sort();
  return {
    labels: sortedKeys.map(key => {
      const [year, month] = key.split('-');
      return new Date(Number(year), Number(month) - 1).toLocaleString('en-US', { month: 'short', year: 'numeric' });
    }),
    income: sortedKeys.map(key => monthlyMap.get(key).income),
    expense: sortedKeys.map(key => monthlyMap.get(key).expense),
  };
}

function renderCharts() {
  const categoryData = buildCategoryData();
  const trendData = buildTrendData();

  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(categoryChartCanvas, {
    type: 'doughnut',
    data: {
      labels: categoryData.labels.length ? categoryData.labels : ['No expense data'],
      datasets: [{
        data: categoryData.values.length ? categoryData.values : [1],
        backgroundColor: [
          '#2563eb', '#f97316', '#10b981', '#8b5cf6', '#ec4899', '#facc15', '#14b8a6', '#fb7185'
        ],
      }]
    },
    options: {
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });

  if (trendChart) trendChart.destroy();
  trendChart = new Chart(trendChartCanvas, {
    type: 'line',
    data: {
      labels: trendData.labels.length ? trendData.labels : ['No data'],
      datasets: [
        {
          label: 'Income',
          data: trendData.income.length ? trendData.income : [0],
          borderColor: '#16a34a',
          backgroundColor: 'rgba(22, 163, 74, 0.18)',
          fill: true,
          tension: 0.3
        },
        {
          label: 'Expense',
          data: trendData.expense.length ? trendData.expense : [0],
          borderColor: '#dc2626',
          backgroundColor: 'rgba(220, 38, 38, 0.18)',
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: {
      scales: {
        y: {
          beginAtZero: true
        }
      },
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });
}

function refreshUI() {
  renderSummary();
  renderTransactions();
  renderCharts();
}

function exportToCsv() {
  const headers = ['Date', 'Type', 'Category', 'Amount', 'Notes'];
  const rows = transactions.map(tx => [
    tx.date,
    tx.type,
    tx.category,
    tx.amount.toFixed(2),
    tx.notes ?? ''
  ]);
  const csv = [headers, ...rows].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'finance-transactions.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function exportToJson() {
  const blob = new Blob([JSON.stringify(transactions, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'finance-transactions.json';
  link.click();
  URL.revokeObjectURL(url);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const transaction = {
    type: document.getElementById('type').value,
    category: document.getElementById('category').value.trim(),
    amount: parseFloat(document.getElementById('amount').value) || 0,
    date: document.getElementById('date').value,
    notes: document.getElementById('notes').value.trim(),
  };

  if (!transaction.category || !transaction.date || transaction.amount <= 0) {
    alert('Please fill in category, date, and amount.');
    return;
  }

  transactions.push(transaction);
  saveTransactions();
  refreshUI();
  form.reset();
  document.getElementById('date').valueAsDate = new Date();
});

exportCsvBtn.addEventListener('click', exportToCsv);
exportJsonBtn.addEventListener('click', exportToJson);
clearAllBtn.addEventListener('click', () => {
  if (!confirm('Clear all saved transactions?')) return;
  transactions = [];
  saveTransactions();
  refreshUI();
});

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('date').valueAsDate = new Date();
  refreshUI();
});
