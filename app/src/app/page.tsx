'use client';

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";

type TransactionType = "income" | "expense";

type Transaction = {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string;
};

type TransactionFormState = {
  type: TransactionType;
  amount: string;
  category: string;
  note: string;
  date: string;
};

const STORAGE_KEY = "smart-balance:transactions";

const FINANCE_TIPS: string[] = [
  "Откладывайте 10–20% дохода сразу после получения — так накопления не зависят от импульсивных трат.",
  "Держите резервный фонд на 3–6 месяцев расходов, чтобы спокойнее пережить непредвиденности.",
  "Фиксируйте даже мелкие траты — регулярный контроль помогает убрать «финансовые утечки».",
  "Сравнивайте обязательные платежи с доходами: расходы свыше 50% доходов сигнализируют об угрозе бюджету.",
];

function formatCurrency(value: number) {
  return value.toLocaleString("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  });
}

function generateId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function percentage(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export default function Home() {
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    if (typeof window === "undefined") return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed: Transaction[] = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }
  });
  const [filter, setFilter] = useState<TransactionType | "all">("all");
  const [error, setError] = useState("");

  const [form, setForm] = useState<TransactionFormState>(() => ({
    type: "expense",
    amount: "",
    category: "",
    note: "",
    date: new Date().toISOString().split("T")[0],
  }));

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }, [transactions]);

  const totals = useMemo(() => {
    const income = transactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + item.amount, 0);
    const expenses = transactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);

    const categories = transactions.reduce<Record<string, number>>((acc, item) => {
      const sign = item.type === "expense" ? -1 : 1;
      acc[item.category || "Без категории"] = (acc[item.category || "Без категории"] || 0) + sign * item.amount;
      return acc;
    }, {});

    return {
      income,
      expenses,
      balance: income - expenses,
      categories,
    };
  }, [transactions]);

  const sortedTransactions = useMemo(
    () =>
      [...transactions].sort((a, b) => {
        if (a.date === b.date) {
          return b.id.localeCompare(a.id);
        }
        return b.date.localeCompare(a.date);
      }),
    [transactions],
  );

  const filteredTransactions = useMemo(
    () =>
      sortedTransactions.filter((item) => {
        if (filter === "all") return true;
        return item.type === filter;
      }),
    [sortedTransactions, filter],
  );

  const topCategoryEntry = useMemo(() => {
    if (!transactions.length) return null;
    const expenseCategories = transactions
      .filter((item) => item.type === "expense")
      .reduce<Record<string, number>>((acc, item) => {
        const key = item.category || "Без категории";
        acc[key] = (acc[key] || 0) + item.amount;
        return acc;
      }, {});
    const sorted = Object.entries(expenseCategories).sort((a, b) => b[1] - a[1]);
    if (!sorted.length) return null;
    return sorted[0];
  }, [transactions]);

  const recommendedSavings = Math.round(totals.income * 0.2);
  const savingRate = percentage(totals.balance, totals.income);

  function resetForm(withType?: TransactionType) {
    setForm({
      type: withType ?? form.type,
      amount: "",
      category: "",
      note: "",
      date: new Date().toISOString().split("T")[0],
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedAmount = parseFloat(form.amount.replace(",", "."));
    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      setError("Введите сумму больше нуля.");
      return;
    }

    const newTransaction: Transaction = {
      id: generateId(),
      type: form.type,
      amount: Math.round(normalizedAmount * 100) / 100,
      category: form.category.trim(),
      note: form.note.trim(),
      date: form.date,
    };

    setTransactions((prev) => [newTransaction, ...prev]);
    setError("");
    resetForm(newTransaction.type);
  }

  return (
    <div className={styles.page}>
      <main className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1>Smart Balance</h1>
            <p>Минималистичный учет расходов и доходов, который помогает строить устойчивые финансовые привычки.</p>
          </div>
          <div className={styles.balanceCard}>
            <span>Текущий баланс</span>
            <strong className={totals.balance >= 0 ? styles.balancePositive : styles.balanceNegative}>
              {formatCurrency(totals.balance)}
            </strong>
            <p>
              Доходы: <strong>{formatCurrency(totals.income)}</strong> · Расходы:{" "}
              <strong>-{formatCurrency(totals.expenses)}</strong>
            </p>
          </div>
        </header>

        <section className={styles.columns}>
          <section className={styles.formSection}>
            <h2>Новая операция</h2>
            <p className={styles.sectionNote}>Отмечайте каждую транзакцию — данные сохраняются локально в браузере.</p>
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.typeSwitch}>
                <button
                  type="button"
                  className={form.type === "expense" ? styles.typeActive : styles.typePassive}
                  onClick={() => setForm((prev) => ({ ...prev, type: "expense" }))}
                >
                  Расход
                </button>
                <button
                  type="button"
                  className={form.type === "income" ? styles.typeActive : styles.typePassive}
                  onClick={() => setForm((prev) => ({ ...prev, type: "income" }))}
                >
                  Доход
                </button>
              </div>

              <label className={styles.field}>
                <span>Сумма</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0"
                  value={form.amount}
                  onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
                />
              </label>

              <label className={styles.field}>
                <span>Категория</span>
                <input
                  type="text"
                  placeholder="Продукты, зарплата, подписки…"
                  value={form.category}
                  onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
                />
              </label>

              <label className={styles.field}>
                <span>Дата</span>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
                />
              </label>

              <label className={styles.field}>
                <span>Комментарий</span>
                <textarea
                  placeholder="Добавьте контекст, чтобы легче анализировать траты"
                  value={form.note}
                  onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                  rows={2}
                />
              </label>

              {error && <p className={styles.error}>{error}</p>}

              <button className={styles.submit} type="submit">
                Сохранить
              </button>
            </form>

            <aside className={styles.tips}>
              <h3>Финансовые подсказки</h3>
              <ul>
                {FINANCE_TIPS.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </aside>
          </section>

          <section className={styles.timeline}>
            <div className={styles.timelineHeader}>
              <h2>Движение средств</h2>
              <div className={styles.filters}>
                <button
                  type="button"
                  className={filter === "all" ? styles.filterActive : styles.filterPassive}
                  onClick={() => setFilter("all")}
                >
                  Все
                </button>
                <button
                  type="button"
                  className={filter === "income" ? styles.filterActive : styles.filterPassive}
                  onClick={() => setFilter("income")}
                >
                  Доходы
                </button>
                <button
                  type="button"
                  className={filter === "expense" ? styles.filterActive : styles.filterPassive}
                  onClick={() => setFilter("expense")}
                >
                  Расходы
                </button>
              </div>
            </div>

            {!filteredTransactions.length ? (
              <p className={styles.empty}>Добавьте первую запись, чтобы увидеть аналитику.</p>
            ) : (
              <ul className={styles.transactionList}>
                {filteredTransactions.map((item) => (
                  <li key={item.id} className={styles.transactionItem}>
                    <div>
                      <span className={styles.transactionCategory}>{item.category || "Без категории"}</span>
                      <p className={styles.transactionNote}>{item.note || "Комментарий не указан"}</p>
                    </div>
                    <div className={styles.transactionMeta}>
                      <strong
                        className={item.type === "income" ? styles.amountPositive : styles.amountNegative}
                      >
                        {item.type === "income" ? "+" : "-"}
                        {formatCurrency(item.amount)}
                      </strong>
                      <span>{new Date(item.date).toLocaleDateString("ru-RU")}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className={styles.analytics}>
              <h3>Финансовая картина</h3>
              <div className={styles.analyticsGrid}>
                <article>
                  <span>Темп накоплений</span>
                  <strong>{savingRate}%</strong>
                  <p>Ориентир — 20% и выше. Настройте цель, чтобы двигаться к финансовой подушке безопасности.</p>
                </article>
                <article>
                  <span>Рекомендовано отложить</span>
                  <strong>{formatCurrency(recommendedSavings)}</strong>
                  <p>Это 20% от доходов. Попробуйте перевести эту сумму на отдельный накопительный счет.</p>
                </article>
                <article>
                  <span>Крупнейшая статья расходов</span>
                  {topCategoryEntry ? (
                    <>
                      <strong>{topCategoryEntry[0]}</strong>
                      <p>
                        {formatCurrency(topCategoryEntry[1])} · {percentage(topCategoryEntry[1], totals.expenses)}% от
                        ежемесячных расходов.
                      </p>
                    </>
                  ) : (
                    <>
                      <strong>Еще не определена</strong>
                      <p>Разбивайте траты на категории — так легче увидеть, куда уходят деньги.</p>
                    </>
                  )}
                </article>
                <article>
                  <span>Дисбаланс категорий</span>
                  {totals.categories && Object.keys(totals.categories).length ? (
                    <p>
                      {Object.entries(totals.categories)
                        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                        .slice(0, 2)
                        .map(([category, value]) => {
                          const prefix = value >= 0 ? "+" : "-";
                          return `${category}: ${prefix}${formatCurrency(Math.abs(value))}`;
                        })
                        .join(" · ")}
                    </p>
                  ) : (
                    <p>Следите за операциями хотя бы неделю, чтобы увидеть паттерны.</p>
                  )}
                </article>
              </div>
            </div>
          </section>
        </section>
      </main>
    </div>
  );
}
