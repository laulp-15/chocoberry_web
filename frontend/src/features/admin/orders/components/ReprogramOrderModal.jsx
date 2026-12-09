// src/features/admin/orders/components/ReprogramOrderModal.jsx
import { useState } from "react";
import Modal from "../../../../shared/components/Modal";
import { formatDisplayDate } from "../utils/orderDisplay";
import { getReprogramDateOptions } from "../utils/orderReprogram";
import "./ReprogramOrderModal.css";

/**
 * Modal para reprogramar la entrega de un pedido cancelado dentro de las
 * 48 horas posteriores a la cancelación. La fecha se elige y se confirma en
 * un solo paso.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {object} props.order
 * @param {(fechaEntrega: string) => Promise<void>} props.onSubmit
 * @param {boolean} [props.submitting]
 */
export default function ReprogramOrderModal({
  open,
  onClose,
  order,
  onSubmit,
  submitting = false,
}) {
  const [selectedDate, setSelectedDate] = useState("");
  const options = order ? getReprogramDateOptions(order.fechaEntrega) : [];
  const canSubmit = Boolean(selectedDate) && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    await onSubmit(selectedDate);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reprogramar entrega"
      maxWidth="sm"
      footer={
        <>
          <button
            type="button"
            className="reprogram-modal-cancel"
            onClick={onClose}
            disabled={submitting}
          >
            Volver
          </button>
          <button
            type="button"
            className="reprogram-modal-submit"
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {submitting ? "Reprogramando..." : "Reprogramar"}
          </button>
        </>
      }
    >
      <div className="reprogram-modal">
        <p className="reprogram-modal-intro">
          Pedido <strong>#{order?.id}</strong>. La entrega actual está
          programada para el{" "}
          <strong>{formatDisplayDate(order?.fechaEntrega)}</strong>.
        </p>

        {options.length === 0 ? (
          <div className="reprogram-modal-empty">
            <i className="fa-solid fa-calendar-xmark" />
            <span>Ya no quedan fechas disponibles para reprogramar.</span>
          </div>
        ) : (
          <>
            <p className="reprogram-modal-hint">
              Elige la nueva fecha de entrega:
            </p>
            <div className="reprogram-modal-options">
              {options.map((option) => {
                const active = option.value === selectedDate;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`reprogram-modal-option${
                      active ? " selected" : ""
                    }`}
                    onClick={() => setSelectedDate(option.value)}
                    disabled={submitting}
                    aria-pressed={active}
                  >
                    <span className="reprogram-modal-option-icon">
                      <i className="fa-solid fa-calendar" />
                    </span>
                    <span className="reprogram-modal-option-text">
                      <strong>{option.label}</strong>
                      <span>{formatDisplayDate(option.value)}</span>
                    </span>
                    <i
                      className={`fa-solid ${
                        active ? "fa-circle-check" : "fa-chevron-right"
                      } reprogram-modal-option-arrow`}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="reprogram-modal-warning">
          <i className="fa-solid fa-circle-info" />
          <span>
            El pedido pasará a <strong>Despachado</strong> y se notificará al
            cliente por correo.
          </span>
        </div>
      </div>
    </Modal>
  );
}
