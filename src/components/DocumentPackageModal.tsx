"use client";

import { useState, useEffect, useCallback } from "react";

type MaterialItem = { name: string; unit: string; qty: number; price: number; sum: number };

type ObjectMeta = {
  id: number;
  name: string;
  address: string;
  customer: string;
  contractor: string;
  contractNumber: string;
  contractDate: string;
  actNumber: string;
  letterNumber: string;
  city: string;
  directorName: string;
  customerSignatory: string;
};

interface Props {
  open: boolean;
  initialFile?: File | null;
  onClose: () => void;
}

export function DocumentPackageModal({ open, initialFile, onClose }: Props) {
  const [objects, setObjects] = useState<ObjectMeta[]>([]);
  const [meta, setMeta] = useState<ObjectMeta | null>(null);
  const [items, setItems] = useState<MaterialItem[]>([
    { name: "Бетон товарный М300", unit: "м3", qty: 45, price: 5500, sum: 247500 },
    { name: "Арматура А500С d12", unit: "т", qty: 3.2, price: 68000, sum: 217600 },
    { name: "Опалубка щитовая", unit: "м2", qty: 120, price: 850, sum: 102000 },
  ]);
  const [includeVat, setIncludeVat] = useState(true);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [forceFormat, setForceFormat] = useState("auto");
  const [fileInfo, setFileInfo] = useState<{
    detectedFormat?: string;
    parseMode?: string;
    supported?: boolean;
    warning?: string | null;
  }>({});

  const parseFile = useCallback(async (file: File, format: string) => {
    setLoading(true);
    setStatusMsg("Читаю документ...");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("forceFormat", format);
      const res = await fetch("/api/documents/parse", { method: "POST", body: fd });
      const data = await res.json();
      setFileInfo({
        detectedFormat: data.detectedFormat,
        parseMode: data.parseMode,
        supported: data.supported,
        warning: data.warning,
      });
      if (!res.ok) {
        setStatusMsg(data.error || "Не удалось прочитать файл");
      } else if (!data.supported) {
        setStatusMsg(data.warning || "Формат не поддерживается — выбери другой в списке");
      } else if (Array.isArray(data.items) && data.items.length > 0) {
        setItems(data.items);
        setStatusMsg(`Формат: ${data.detectedFormat} • распознано позиций: ${data.items.length}`);
      } else {
        setStatusMsg(`Формат: ${data.detectedFormat} • таблица не найдена, но текст загружен`);
      }
    } catch {
      setStatusMsg("Ошибка загрузки файла");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    fetch("/api/objects")
      .then((r) => r.json())
      .then((d) => {
        const list: ObjectMeta[] = d.objects || [];
        setObjects(list);
        if (!meta && list.length > 0) setMeta(list[0]);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (initialFile) {
      setSelectedFile(initialFile);
      setForceFormat("auto");
      parseFile(initialFile, "auto");
    }
  }, [open, initialFile, parseFile]);

  if (!open || !meta) return null;

  const updateItem = (idx: number, field: keyof MaterialItem, value: string | number) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, [field]: value } as MaterialItem;
        if (field === "qty" || field === "price") {
          const q = Number(field === "qty" ? value : next.qty) || 0;
          const p = Number(field === "price" ? value : next.price) || 0;
          next.qty = q;
          next.price = p;
          next.sum = +(q * p).toFixed(2);
        }
        return next;
      })
    );
  };

  const addRow = () => {
    setItems((prev) => [...prev, { name: "Новый материал", unit: "шт", qty: 1, price: 0, sum: 0 }]);
  };

  const removeRow = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const subtotal = items.reduce((acc, it) => acc + (Number(it.qty) * Number(it.price) || 0), 0);
  const vat = includeVat ? +(subtotal * 0.2).toFixed(2) : 0;
  const total = +(subtotal + vat).toFixed(2);

  const downloadDoc = async (type: "atg" | "letter" | "estimate" | "zip") => {
    setLoading(true);
    setStatusMsg("Формирую документ...");
    try {
      const res = await fetch("/api/documents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          objectMeta: meta,
          items: items.map((it) => ({ ...it, sum: +(it.qty * it.price).toFixed(2) })),
          includeVat,
        }),
      });
      if (!res.ok) {
        setStatusMsg("Ошибка: " + (await res.text()));
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i);
      const filename = match ? decodeURIComponent(match[1]) : `document_${type}.docx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Готово: ${filename}`);
    } catch {
      setStatusMsg("Ошибка соединения при генерации");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pkg-overlay" onClick={onClose}>
      <div className="pkg-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pkg-header">
          <h3>📦 Пакет документов: АТГ + Письмо + Смета</h3>
          <button className="pkg-close" onClick={onClose}>✕</button>
        </div>

        <div className="pkg-body">
          <div className="pkg-section">
            <label className="pkg-label">Объект из реестра</label>
            <select
              className="pkg-select"
              value={meta.id}
              onChange={(e) => {
                const found = objects.find((o) => o.id === Number(e.target.value));
                if (found) setMeta(found);
              }}
            >
              {objects.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>

          {selectedFile && (
            <div className="pkg-format-row">
              <span className="pkg-format-badge">
                📄 {selectedFile.name}
                {fileInfo.detectedFormat ? ` • определён: ${fileInfo.detectedFormat}` : ""}
              </span>
              <select
                className="pkg-select pkg-format-select"
                value={forceFormat}
                onChange={(e) => {
                  const next = e.target.value;
                  setForceFormat(next);
                  parseFile(selectedFile, next);
                }}
              >
                <option value="auto">Авто (по расширению)</option>
                <option value="xlsx">Таблица Excel/CSV</option>
                <option value="csv">CSV</option>
                <option value="docx">Word (.docx)</option>
                <option value="pdf">PDF</option>
                <option value="text">Текст / Код</option>
              </select>
            </div>
          )}

          <div className="pkg-grid">
            <input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} placeholder="Объект" />
            <input value={meta.address} onChange={(e) => setMeta({ ...meta, address: e.target.value })} placeholder="Адрес" />
            <input value={meta.customer} onChange={(e) => setMeta({ ...meta, customer: e.target.value })} placeholder="Заказчик" />
            <input value={meta.contractor} onChange={(e) => setMeta({ ...meta, contractor: e.target.value })} placeholder="Подрядчик" />
            <input value={meta.contractNumber} onChange={(e) => setMeta({ ...meta, contractNumber: e.target.value })} placeholder="№ договора" />
            <input value={meta.actNumber} onChange={(e) => setMeta({ ...meta, actNumber: e.target.value })} placeholder="№ АТГ" />
            <input value={meta.letterNumber} onChange={(e) => setMeta({ ...meta, letterNumber: e.target.value })} placeholder="№ письма" />
            <input value={meta.directorName} onChange={(e) => setMeta({ ...meta, directorName: e.target.value })} placeholder="Директор (ФИО)" />
          </div>

          <div className="pkg-section">
            <div className="pkg-table-head">
              <span>Ведомость материалов</span>
              <button className="pkg-small-btn" onClick={addRow}>+ Добавить строку</button>
            </div>

            <div className="pkg-table-wrap">
              <table className="pkg-table">
                <thead>
                  <tr>
                    <th>Наименование</th>
                    <th>Ед.</th>
                    <th>Кол-во</th>
                    <th>Цена</th>
                    <th>Сумма</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td><input value={it.name} onChange={(e) => updateItem(idx, "name", e.target.value)} /></td>
                      <td><input className="w-60" value={it.unit} onChange={(e) => updateItem(idx, "unit", e.target.value)} /></td>
                      <td><input className="w-80" type="number" value={it.qty} onChange={(e) => updateItem(idx, "qty", parseFloat(e.target.value) || 0)} /></td>
                      <td><input className="w-100" type="number" value={it.price} onChange={(e) => updateItem(idx, "price", parseFloat(e.target.value) || 0)} /></td>
                      <td className="pkg-sum-cell">{(it.qty * it.price).toLocaleString("ru-RU", { minimumFractionDigits: 2 })}</td>
                      <td><button className="pkg-del-btn" onClick={() => removeRow(idx)}>×</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pkg-totals">
            <label className="pkg-vat-label">
              <input type="checkbox" checked={includeVat} onChange={(e) => setIncludeVat(e.target.checked)} />
              НДС 20%
            </label>
            <div>
              <div>Итого: <b>{subtotal.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽</b></div>
              {includeVat && <div>НДС: <b>{vat.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽</b></div>}
              <div className="pkg-grand-total">Всего: <b>{total.toLocaleString("ru-RU", { minimumFractionDigits: 2 })} ₽</b></div>
            </div>
          </div>

          {statusMsg && <div className="pkg-status">{statusMsg}</div>}
        </div>

        <div className="pkg-footer">
          <button disabled={loading} className="pkg-doc-btn" onClick={() => downloadDoc("atg")}>⬇ АТГ (.docx)</button>
          <button disabled={loading} className="pkg-doc-btn" onClick={() => downloadDoc("letter")}>⬇ Письмо СМР (.docx)</button>
          <button disabled={loading} className="pkg-doc-btn" onClick={() => downloadDoc("estimate")}>⬇ Смета (.docx)</button>
          <button disabled={loading} className="pkg-doc-btn primary" onClick={() => downloadDoc("zip")}>📦 Скачать все 3 (.zip)</button>
        </div>
      </div>
    </div>
  );
}
