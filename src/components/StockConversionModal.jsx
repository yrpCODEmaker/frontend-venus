import React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Hammer, Trash2, X, CheckCircle2 } from 'lucide-react';
import './StockConversionModal.css';

/**
 * Modal Inteligente para resolver discrepancias de stock al cargar o facturar una cotización.
 * Permite transformar productos de stock sin inventario suficiente a Encargos Personalizados de Taller
 * conservando todas sus propiedades (catálogo, tela, material, precio, notas e imágenes).
 */
function StockConversionModal({
  isOpen,
  conflictItems = [],
  currentIndex = 0,
  onConvert,
  onConvertAll,
  onRemove,
  onCancel,
}) {
  if (!isOpen || !conflictItems || conflictItems.length === 0) return null;

  const currentItem = conflictItems[currentIndex] || conflictItems[0];
  const totalConflicts = conflictItems.length;
  const isMultiple = totalConflicts > 1;

  const cantReq = currentItem.cantidad_cotizada || currentItem.cantidad || 1;
  const cantDisp = currentItem.cantidad_disponible || 0;

  return createPortal(
    <div className="modal-overlay stock-conversion-overlay animate-fade-in" role="dialog" aria-modal="true">
      <div className="modal-content glass-panel stock-conversion-modal animate-scale-up">
        {/* Header con icono de alerta */}
        <div className="stock-modal-header">
          <div className="stock-alert-icon-wrap">
            <AlertTriangle className="stock-alert-icon" size={26} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 className="stock-modal-title">Stock No Disponible</h3>
            {isMultiple && (
              <span className="stock-conflict-counter">
                Discrepancia {currentIndex + 1} de {totalConflicts}
              </span>
            )}
          </div>
          <button 
            type="button" 
            className="btn-icon" 
            onClick={onCancel}
            title="Cerrar y cancelar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div className="stock-modal-body">
          <div className="stock-product-box">
            <h4 className="stock-product-name">{currentItem.nombre || 'Producto de Stock'}</h4>
            {currentItem.stock_id && (
              <span className="stock-code-tag">Código: {currentItem.stock_id}</span>
            )}

            <div className="stock-quantities-row">
              <div className="qty-stat-badge stat-required">
                <span className="qty-label">Requerido en Cotización:</span>
                <span className="qty-val">{cantReq} unidad{cantReq > 1 ? 'es' : ''}</span>
              </div>
              <div className="qty-stat-badge stat-available">
                <span className="qty-label">Disponible en Almacén:</span>
                <span className="qty-val">{cantDisp} unidad{cantDisp !== 1 ? 'es' : ''}</span>
              </div>
            </div>
          </div>

          <p className="stock-explanation-text">
            El producto en stock <strong>"{currentItem.nombre}"</strong> ya no cuenta con existencias suficientes en almacén (Disponible: {cantDisp}, Requerido: {cantReq}).
          </p>

          <div className="stock-conversion-card">
            <div className="conversion-card-header">
              <Hammer size={18} className="text-primary" />
              <strong>¿Deseas convertir este ítem en un Encargo de Fabricación Personalizado?</strong>
            </div>
            <p className="conversion-card-details">
              Se conservarán <strong>intactos</strong> todos sus parámetros: tela, material, modelo de catálogo, precio pactado, descripción e imágenes. Al emitir la factura pasará automáticamente al flujo de fabricación de taller.
            </p>
          </div>
        </div>

        {/* Acciones */}
        <div className="stock-modal-actions">
          <div className="actions-left">
            <button
              type="button"
              className="btn-action-remove-item"
              onClick={() => onRemove(currentItem)}
              title="Quitar este producto de la cotización"
            >
              <Trash2 size={16} /> Quitar Ítem
            </button>
          </div>

          <div className="actions-right">
            <button
              type="button"
              className="btn-secondary"
              onClick={onCancel}
            >
              Cancelar
            </button>

            {isMultiple && onConvertAll && (
              <button
                type="button"
                className="btn-convert-all"
                onClick={() => onConvertAll(conflictItems)}
                title="Convertir todos los ítems sin stock a encargos"
              >
                <CheckCircle2 size={16} /> Convertir Todos ({totalConflicts})
              </button>
            )}

            <button
              type="button"
              className="btn-action-primary btn-convert-single"
              onClick={() => onConvert(currentItem)}
            >
              <Hammer size={16} /> Convertir a Encargo
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default StockConversionModal;
