import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { api, getApiBaseUrl } from '../services/api';
import StockConversionModal from '../components/StockConversionModal';
import { 
  formatCurrency, 
  formatCurrencyInput, 
  parseCurrencyInput, 
  formatPhoneInput, 
  formatArea, 
  formatMaterialAndTela, 
  cleanFieldValue, 
  formatInvoiceWhatsAppText,
  formatCotizacionWhatsAppText
} from '../utils/formatters';
import { 
  ShoppingCart, 
  ReceiptText, 
  Trash2, 
  UserPlus, 
  DollarSign, 
  Search, 
  Eye, 
  CheckCircle, 
  X, 
  UserCheck, 
  Zap, 
  Loader2, 
  FileDown, 
  Image, 
  MessageCircle, 
  Check, 
  FileText, 
  Edit3, 
  BookmarkPlus, 
  RefreshCw, 
  AlertTriangle 
} from 'lucide-react';
import './Invoices.css';

function Invoices() {
  const { 
    facturas, cotizaciones, activeCotizacionId, setActiveCotizacionId,
    fetchCotizaciones, createCotizacion, updateCotizacion, deleteCotizacion, emitirFacturaCotizacion,
    setCart, clientes, cart, removeFromCart, updateCartQuantity, clearCart,
    createInvoice, dispatchInvoice, addPago, declararPerdida, perdonarDeuda, 
    createCliente, showNotification, hasPermission, config, items 
  } = useApp();

  const [activeTab, setActiveTab] = useState('new'); // 'new' | 'cotizaciones' | 'list'
  const [search, setSearch] = useState('');
  const [cotizacionSearch, setCotizacionSearch] = useState('');
  const [cotizacionFilterEstado, setCotizacionFilterEstado] = useState('todos'); // 'todos' | 'pendiente' | 'facturada'

  // Selección de cliente interactiva
  const [selectedClienteId, setSelectedClienteId] = useState('');
  const [isSelectingClient, setIsSelectingClient] = useState(false);
  const [clientSearchText, setClientSearchText] = useState('');
  
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [expandedCotizItemId, setExpandedCotizItemId] = useState(null);

  // Estado de descarga de facturas
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);
  const [copiedCotizacionWhatsapp, setCopiedCotizacionWhatsapp] = useState(false);

  // Estados para Modal de Conversión de Stock Inteligente
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockConflictItems, setStockConflictItems] = useState([]);
  const [stockConflictIndex, setStockConflictIndex] = useState(0);
  const [pendingCotizacion, setPendingCotizacion] = useState(null);
  const [pendingCotizacionItems, setPendingCotizacionItems] = useState([]);

  // Estado para Modal de Detalle de Cotización
  const [selectedCotizacion, setSelectedCotizacion] = useState(null);

  // Facturación Rápida (Casilla y 3 campos)
  const [isFastBilling, setIsFastBilling] = useState(true);
  const [fastNombre, setFastNombre] = useState('');
  const [fastApellido, setFastApellido] = useState('');
  const [fastTelefono, setFastTelefono] = useState('');

  // Form para Factura / Cotización
  const [isPartialPayment, setIsPartialPayment] = useState(false);
  const [montoPagadoInput, setMontoPagadoInput] = useState('');
  const [entregaDomicilio, setEntregaDomicilio] = useState(false);
  const [direccionEntrega, setDireccionEntrega] = useState('');
  const [garantiaHasta, setGarantiaHasta] = useState('1 Año');

  // Modal de Crear Cliente Rápido
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [newClienteNombre, setNewClienteNombre] = useState('');
  const [newClienteApellido, setNewClienteApellido] = useState('');
  const [newClienteTelefono, setNewClienteTelefono] = useState('');
  const [newClienteDomicilio, setNewClienteDomicilio] = useState('');

  // Modal de Detalle de Factura
  const [selectedFactura, setSelectedFactura] = useState(null);
  const [montoAbono, setMontoAbono] = useState('');
  const [notaAbono, setNotaAbono] = useState('');

  const totalCart = (cart || []).reduce((sum, item) => sum + ((parseFloat(item.precio) || 0) * (parseInt(item.cantidad) || 1)), 0);
  const effectiveMontoPagado = isPartialPayment ? (parseFloat(montoPagadoInput) || 0) : totalCart;
  const restanteCart = Math.max(0, totalCart - effectiveMontoPagado);

  const handleDownloadPdf = async (facturaId) => {
    setDownloadingPdf(true);
    try {
      await api.downloadFacturaPdf(facturaId);
    } catch (err) {
      showNotification(`Error al generar PDF: ${err.message}`, 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadPng = async (facturaId) => {
    setDownloadingPng(true);
    try {
      await api.downloadFacturaPng(facturaId);
    } catch (err) {
      showNotification(`Error al generar PNG: ${err.message}`, 'error');
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleSendWhatsApp = async (factura) => {
    try {
      const formattedText = formatInvoiceWhatsAppText(
        factura,
        groupedSelectedItems,
        config?.company_info
      );

      let copiedOk = false;
      if (navigator?.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(formattedText);
          copiedOk = true;
        } catch (err) {
          console.warn('Error al copiar con navigator.clipboard:', err);
        }
      }

      if (!copiedOk) {
        try {
          const textArea = document.createElement("textarea");
          textArea.value = formattedText;
          textArea.style.position = "fixed";
          textArea.style.left = "-999999px";
          textArea.style.top = "-999999px";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
          copiedOk = true;
        } catch (e) {
          console.warn('Fallback clipboard copy failed:', e);
        }
      }

      setCopiedWhatsapp(true);
      setTimeout(() => setCopiedWhatsapp(false), 2500);

      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

      if (isMobile) {
        const rawPhone = factura.cliente_telefono || factura.cliente?.telefono || '';
        const cleanPhone = (rawPhone || '').replace(/\D/g, '');

        let waUrl = '';
        if (cleanPhone.length >= 7) {
          waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(formattedText)}`;
        } else {
          waUrl = `https://wa.me/?text=${encodeURIComponent(formattedText)}`;
        }

        window.open(waUrl, '_blank', 'noopener,noreferrer');
        showNotification('Factura copiada al portapapeles y abriendo WhatsApp...', 'success');
      } else {
        showNotification('¡Texto de la factura copiado al portapapeles listo para pegar!', 'success');
      }
    } catch (err) {
      showNotification(`Error al formatear factura para WhatsApp: ${err.message}`, 'error');
    }
  };

  const handleSendCotizacionWhatsApp = async (cotizacion) => {
    try {
      const itemsList = cotizacion.datos?.items || cotizacion.items || [];
      const formattedText = formatCotizacionWhatsAppText(
        cotizacion,
        itemsList,
        config?.company_info
      );

      let copiedOk = false;
      if (navigator?.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(formattedText);
          copiedOk = true;
        } catch (err) {
          console.warn('Error al copiar con navigator.clipboard:', err);
        }
      }

      if (!copiedOk) {
        try {
          const textArea = document.createElement("textarea");
          textArea.value = formattedText;
          textArea.style.position = "fixed";
          textArea.style.left = "-999999px";
          textArea.style.top = "-999999px";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
          copiedOk = true;
        } catch (e) {
          console.warn('Fallback clipboard copy failed:', e);
        }
      }

      setCopiedCotizacionWhatsapp(true);
      setTimeout(() => setCopiedCotizacionWhatsapp(false), 2500);

      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

      if (isMobile) {
        const rawPhone = cotizacion.cliente_telefono || cotizacion.cliente?.telefono || cotizacion.datos?.cliente?.telefono || '';
        const cleanPhone = (rawPhone || '').replace(/\D/g, '');

        let waUrl = '';
        if (cleanPhone.length >= 7) {
          waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(formattedText)}`;
        } else {
          waUrl = `https://wa.me/?text=${encodeURIComponent(formattedText)}`;
        }

        window.open(waUrl, '_blank', 'noopener,noreferrer');
        showNotification('Cotización copiada al portapapeles y abriendo WhatsApp...', 'success');
      } else {
        showNotification('¡Texto de la cotización copiado al portapapeles listo para pegar!', 'success');
      }
    } catch (err) {
      showNotification(`Error al formatear cotización para WhatsApp: ${err.message}`, 'error');
    }
  };

  const getFullFactura = (factura) => {
    if (!factura) return null;
    let parsedIds = [];
    if (typeof factura.items_id === 'string') {
      if (factura.items_id.startsWith('[')) {
        try { parsedIds = JSON.parse(factura.items_id); } catch { parsedIds = []; }
      } else {
        parsedIds = factura.items_id.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (Array.isArray(factura.items_id)) {
      parsedIds = factura.items_id;
    }
    const invoiceItems = (items || []).filter(it => parsedIds.includes(it.id) || parsedIds.includes(String(it.id)));
    const matchedClient = (clientes || []).find(c => String(c.id) === String(factura.cliente_id)) || (typeof factura.cliente === 'object' ? factura.cliente : null);

    return {
      ...factura,
      cliente_nombre: factura.cliente_nombre || matchedClient?.nombre || '',
      cliente_apellido: factura.cliente_apellido || matchedClient?.apellido || '',
      cliente_telefono: factura.cliente_telefono || matchedClient?.telefono || '',
      cliente_domicilio: factura.cliente_domicilio || matchedClient?.domicilio || '',
      items: invoiceItems
    };
  };

  const fullSelectedFactura = getFullFactura(selectedFactura);

  const getGroupedItems = (itemsList) => {
    if (!itemsList || itemsList.length === 0) return [];
    const grouped = [];
    itemsList.forEach(it => {
      const key = `${it.nombre}_${it.catalogo_id || ''}_${it.color || ''}_${it.tela || ''}_${it.material || ''}_${it.area || ''}_${it.tipo_mueble || ''}_${it.precio || ''}`;
      const existing = grouped.find(g => g.key === key);
      if (existing) {
        existing.cantidad += (parseInt(it.cantidad) || 1);
        existing.subtotal += (parseFloat(it.subtotal) || 0);
        existing.ids.push(it.id);
      } else {
        grouped.push({ ...it, key, cantidad: parseInt(it.cantidad) || 1, subtotal: parseFloat(it.subtotal) || 0, ids: [it.id] });
      }
    });
    return grouped;
  };

  const groupedSelectedItems = fullSelectedFactura ? getGroupedItems(fullSelectedFactura.items) : [];

  const selectedClientObj = (clientes || []).find(c => String(c.id) === String(selectedClienteId));

  // --- Búsqueda y Filtrado de Clientes (con Debouncing y Backend) ---
  const [debouncedClientSearch, setDebouncedClientSearch] = useState('');
  const [searchedClients, setSearchedClients] = useState(null);
  const [isSearchingClients, setIsSearchingClients] = useState(false);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedClientSearch(clientSearchText);
    }, 400); // 400ms debounce
    return () => clearTimeout(handler);
  }, [clientSearchText]);

  useEffect(() => {
    if (!debouncedClientSearch) {
      setSearchedClients(null);
      return;
    }
    const fetchClients = async () => {
      setIsSearchingClients(true);
      try {
        const results = await api.getClientes({ search: debouncedClientSearch, limit: 50 });
        setSearchedClients(results);
      } catch (err) {
        console.error("Error buscando clientes:", err);
      } finally {
        setIsSearchingClients(false);
      }
    };
    fetchClients();
  }, [debouncedClientSearch]);

  const displayedClients = searchedClients !== null 
    ? searchedClients 
    : (clientes || []).slice(0, 50);

  // Helper centralizado para empaquetar el payload de Factura / Cotización
  const buildFormPayload = async () => {
    if (cart.length === 0) {
      showNotification('El carrito está vacío. Agrega productos desde Catálogo o Stock.', 'error');
      return null;
    }

    if (!isFastBilling && !selectedClienteId) {
      showNotification(
        'Debes seleccionar un cliente registrado o activar la casilla "Facturación Rápida" para continuar.',
        'error'
      );
      return null;
    }

    if (isFastBilling && !fastNombre.trim()) {
      showNotification('Por favor ingresa al menos el Nombre para Facturación Rápida.', 'error');
      return null;
    }

    const dataURLtoFile = (dataurl, filename = 'imagen.jpg') => {
      if (!dataurl || typeof dataurl !== 'string' || !dataurl.startsWith('data:')) return null;
      try {
        const arr = dataurl.split(',');
        const mimeMatch = arr[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        return new File([u8arr], filename, { type: mime });
      } catch (e) {
        console.error("Error convirtiendo Data URI a File:", e);
        return null;
      }
    };

    const itemsArrays = await Promise.all(cart.map(async (item) => {
      let mainImageId = item.image_id || null;
      let mainFileToUpload = item.image_file;
      if (!mainFileToUpload && item.image_preview && typeof item.image_preview === 'string' && item.image_preview.startsWith('data:')) {
        mainFileToUpload = dataURLtoFile(item.image_preview, 'foto_principal.jpg');
      }

      if (mainFileToUpload) {
        try {
          const uploadRes = await api.uploadImage(mainFileToUpload);
          if (uploadRes && uploadRes.id) {
            mainImageId = uploadRes.id;
          }
        } catch (e) {
          console.error("Error subiendo foto principal:", e);
        }
      }

      let apoyoImageIds = [];
      const rawApoyoList = [
        ...(item.imagenes_apoyo_files || []),
        ...(item.imagenes_apoyo_previews || []),
        ...(item.imagenes_apoyo || [])
      ];

      const uniqueApoyoList = Array.from(new Set(rawApoyoList));

      if (uniqueApoyoList.length > 0) {
        for (const fileItem of uniqueApoyoList) {
          let fileToUpload = null;
          if (fileItem instanceof File || (fileItem && typeof fileItem === 'object' && fileItem.name)) {
            fileToUpload = fileItem;
          } else if (typeof fileItem === 'string' && fileItem.startsWith('data:')) {
            fileToUpload = dataURLtoFile(fileItem, 'imagen_apoyo.jpg');
          }

          if (fileToUpload) {
            try {
              const uploadRes = await api.uploadImage(fileToUpload);
              if (uploadRes && uploadRes.id) {
                apoyoImageIds.push(uploadRes.id);
              }
            } catch (e) {
              console.error("Error subiendo imagen de apoyo:", e);
            }
          } else if (typeof fileItem === 'string' && fileItem.trim() !== '' && !fileItem.startsWith('data:') && !fileItem.startsWith('blob:')) {
            apoyoImageIds.push(fileItem.trim());
          }
        }
      }

      const rawCatId = item.catalogo_id || (!item.isStock ? item.id : null);
      const cleanCatId = (rawCatId && !String(rawCatId).startsWith('cart_')) ? String(rawCatId) : null;
      const rawStockId = item.stock_id || (item.isStock ? item.id : null);
      const cleanStockId = (rawStockId && !String(rawStockId).startsWith('cart_') && !String(rawStockId).includes('.')) ? String(rawStockId) : null;

      const cleanParam = (val) => {
        if (!val) return null;
        const strVal = String(val).trim();
        if (!strVal) return null;
        const lower = strVal.toLowerCase();
        if (['null', 'undefined', 'ninguno', 'ninguna', 'por definir', 'none'].includes(lower)) return null;
        try {
          const parsed = JSON.parse(strVal);
          if (Array.isArray(parsed)) {
            const validElems = parsed.filter(e => {
              if (!e) return false;
              const eStr = String(e).trim().toLowerCase();
              return !['null', 'undefined', 'ninguno', 'ninguna', 'por definir', 'none'].includes(eStr);
            });
            if (validElems.length === 0) return null;
            return JSON.stringify(validElems);
          }
        } catch {}
        return strVal;
      };

      const baseItem = {
        stock_id: cleanStockId,
        catalogo_id: cleanCatId,
        image_id: mainImageId,
        imagenes_apoyo: apoyoImageIds,
        nombre: item.nombre || 'Producto',
        tipo: (item.isStock || cleanStockId) ? 'stock' : 'encargo',
        tela: cleanParam(item.tela),
        material: cleanParam(item.material),
        descripcion: item.descripcion || '',
        area: Array.isArray(item.area) ? item.area.join(', ') : (item.area || 'Tapicería'),
        tipo_mueble: item.tipo_mueble || item.tipo || 'Mueble'
      };

      const qty = parseInt(item.cantidad) || 1;
      const unitPrice = parseFloat(item.precio) || 0;

      if (!item.isStock && !cleanStockId && qty > 1) {
        return Array.from({ length: qty }).map(() => ({
          ...baseItem,
          cantidad: 1,
          subtotal: unitPrice
        }));
      }

      return [{
        ...baseItem,
        cantidad: qty,
        subtotal: parseFloat(item.precio * item.cantidad) || 0
      }];
    }));

    const formattedItems = itemsArrays.flat();

    const clientPayload = isFastBilling ? {
      nombre: fastNombre.trim(),
      apellido: fastApellido.trim() || null,
      telefono: fastTelefono.trim() || null
    } : null;

    const effMontoPagado = isPartialPayment 
      ? (parseFloat(montoPagadoInput) || 0) 
      : parseFloat(totalCart);

    return {
      cliente_id: (!isFastBilling && selectedClienteId) ? String(selectedClienteId) : null,
      cliente: clientPayload,
      total: parseFloat(totalCart) || 0,
      monto_pagado: effMontoPagado,
      pago_parcial: isPartialPayment ? 1 : 0,
      items: formattedItems,
      entrega_domicilio: Boolean(entregaDomicilio),
      direccion_entrega: direccionEntrega || (selectedClientObj ? selectedClientObj.domicilio : ''),
      garantia_hasta: garantiaHasta || '1 Año',
      facturacion_rapida: isFastBilling ? 1 : 0
    };
  };

  const resetEditorForm = () => {
    setSelectedClienteId('');
    setFastNombre('');
    setFastApellido('');
    setFastTelefono('');
    setIsFastBilling(true);
    setIsPartialPayment(false);
    setMontoPagadoInput('');
    setEntregaDomicilio(false);
    setDireccionEntrega('');
    setActiveCotizacionId(null);
    clearCart();
  };

  // 1. Emitir Factura Oficial
  const handleCreateInvoice = async (e) => {
    if (e) e.preventDefault();
    const payload = await buildFormPayload();
    if (!payload) return;

    // Si estamos trabajando sobre una cotización activa, emitir desde la cotización
    if (activeCotizacionId) {
      try {
        const res = await emitirFacturaCotizacion(activeCotizacionId, {
          monto_pagado: payload.monto_pagado,
          pago_parcial: payload.pago_parcial,
          entrega_domicilio: payload.entrega_domicilio,
          direccion_entrega: payload.direccion_entrega,
          garantia_hasta: payload.garantia_hasta,
          items: payload.items
        });
        if (res) {
          resetEditorForm();
          setActiveTab('list');
        }
      } catch (err) {
        if (err.status === 400 || err.status === 409 || err.message?.includes('Stock') || err.message?.includes('insuficiente') || err.message?.includes('disponible')) {
          showNotification('Conflicto de stock al emitir factura. Verificando disponibilidad...', 'info');
          await handleLoadCotizacionIntoEditor(activeCotizacionId);
        }
      }
      return;
    }

    const success = await createInvoice(payload);
    if (success) {
      resetEditorForm();
      setActiveTab('list');
    }
  };

  // 2. Emitir Cotización Nueva
  const handleEmitirCotizacion = async () => {
    const payload = await buildFormPayload();
    if (!payload) return;

    const res = await createCotizacion(payload);
    if (res) {
      resetEditorForm();
      setActiveTab('cotizaciones');
    }
  };

  // 3. Guardar Cambios en Cotización Existente
  const handleGuardarCambiosCotizacion = async () => {
    if (!activeCotizacionId) return;
    const payload = await buildFormPayload();
    if (!payload) return;

    const res = await updateCotizacion(activeCotizacionId, payload);
    if (res) {
      resetEditorForm();
      setActiveTab('cotizaciones');
    }
  };

  // Salir del modo edición de cotización
  const handleExitCotizacionEditing = () => {
    const confirmExit = window.confirm('¿Deseas salir del modo de edición de cotización? Se limpiará el formulario actual.');
    if (confirmExit) {
      resetEditorForm();
    }
  };

  // 4. Hidratar el editor con los datos de una cotización
  const hydrateEditorFromCotizacion = (cotizDetail) => {
    const datos = cotizDetail.datos || {};
    setActiveCotizacionId(cotizDetail.id);

    // Cliente
    if (datos.cliente_id) {
      setSelectedClienteId(String(datos.cliente_id));
      setIsFastBilling(false);
      setFastNombre('');
      setFastApellido('');
      setFastTelefono('');
    } else if (datos.cliente) {
      setIsFastBilling(true);
      setSelectedClienteId('');
      setFastNombre(datos.cliente.nombre || '');
      setFastApellido(datos.cliente.apellido || '');
      setFastTelefono(datos.cliente.telefono || '');
    } else {
      setIsFastBilling(true);
      setSelectedClienteId('');
      setFastNombre('');
      setFastApellido('');
      setFastTelefono('');
    }

    // Parámetros de entrega y garantía
    setEntregaDomicilio(Boolean(datos.entrega_domicilio));
    setDireccionEntrega(datos.direccion_entrega || '');
    setGarantiaHasta(datos.garantia_hasta || '1 Año');

    // Pagos
    setIsPartialPayment(Boolean(datos.pago_parcial));
    setMontoPagadoInput(datos.monto_pagado ? String(datos.monto_pagado) : '');

    // Cargar Ítems en el Carrito
    const rawItems = datos.items || [];
    const baseUrl = getApiBaseUrl().replace(/\/+$/, '');

    const newCart = rawItems.map((it, idx) => {
      const isStk = it.tipo === 'stock' && Boolean(it.stock_id);
      const mainImg = it.image_id 
        ? `${baseUrl}/images/${it.image_id}` 
        : (it.image_url || it.image_preview || '');

      const apoyoPreviews = (it.imagenes_apoyo || []).map(imgId => `${baseUrl}/images/${imgId}`);

      return {
        id: Date.now() + idx + Math.random(),
        stock_id: isStk ? it.stock_id : null,
        catalogo_id: it.catalogo_id || null,
        image_id: it.image_id || null,
        image_preview: mainImg,
        imagenes_apoyo: it.imagenes_apoyo || [],
        imagenes_apoyo_previews: apoyoPreviews,
        nombre: it.nombre || 'Producto Cotizado',
        tipo: isStk ? 'stock' : 'encargo',
        isStock: isStk,
        tela: it.tela || it.color || '',
        color: it.color || it.tela || '',
        material: it.material || '',
        descripcion: it.descripcion || '',
        area: it.area || 'Tapicería',
        tipo_mueble: it.tipo_mueble || 'Mueble',
        precio: it.subtotal && it.cantidad ? (parseFloat(it.subtotal) / parseInt(it.cantidad)) : (parseFloat(it.precio) || parseFloat(it.subtotal) || 0),
        cantidad: parseInt(it.cantidad) || 1
      };
    });

    setCart(newCart);
    setActiveTab('new');
    showNotification(`Cotización #${cotizDetail.id} cargada en el editor`, 'info');
  };

  // 5. Cargar Cotización en Editor (con verificación de stock)
  const handleLoadCotizacionIntoEditor = async (cotizacionId) => {
    try {
      const cotDetail = await api.getCotizacionDetail(cotizacionId);
      if (!cotDetail) {
        showNotification('No se pudo obtener el detalle de la cotización', 'error');
        return;
      }

      const verifStock = cotDetail.items_verificacion_stock || [];
      const conflicts = verifStock.filter(v => v.suficiente === false || v.existe === false);

      if (conflicts.length > 0) {
        // Disparar Modal Inteligente de Conversión
        setPendingCotizacion(cotDetail);
        setPendingCotizacionItems([...(cotDetail.datos?.items || [])]);
        setStockConflictItems(conflicts);
        setStockConflictIndex(0);
        setStockModalOpen(true);
      } else {
        hydrateEditorFromCotizacion(cotDetail);
      }
    } catch (err) {
      showNotification(`Error al cargar cotización: ${err.message}`, 'error');
    }
  };

  // Manejadores del Modal de Conversión de Stock a Encargo
  const handleStockConvert = (conflictItem) => {
    const updated = pendingCotizacionItems.map(it => {
      if (it.stock_id === conflictItem.stock_id || (it.tipo === 'stock' && it.nombre === conflictItem.nombre)) {
        return {
          ...it,
          tipo: 'encargo',
          stock_id: null
        };
      }
      return it;
    });
    setPendingCotizacionItems(updated);

    if (stockConflictIndex + 1 < stockConflictItems.length) {
      setStockConflictIndex(prev => prev + 1);
    } else {
      setStockModalOpen(false);
      hydrateEditorFromCotizacion({
        ...pendingCotizacion,
        datos: {
          ...pendingCotizacion.datos,
          items: updated
        }
      });
      showNotification(`"${conflictItem.nombre}" convertido a Encargo de Fabricación`, 'success');
    }
  };

  const handleStockConvertAll = (allConflicts) => {
    const conflictIds = new Set(allConflicts.map(c => c.stock_id).filter(Boolean));
    const conflictNames = new Set(allConflicts.map(c => c.nombre).filter(Boolean));

    const updated = pendingCotizacionItems.map(it => {
      if ((it.stock_id && conflictIds.has(it.stock_id)) || (it.tipo === 'stock' && conflictNames.has(it.nombre))) {
        return {
          ...it,
          tipo: 'encargo',
          stock_id: null
        };
      }
      return it;
    });

    setStockModalOpen(false);
    hydrateEditorFromCotizacion({
      ...pendingCotizacion,
      datos: {
        ...pendingCotizacion.datos,
        items: updated
      }
    });
    showNotification('Todos los ítems sin stock fueron convertidos a Encargos de Fabricación', 'success');
  };

  const handleStockRemove = (conflictItem) => {
    const updated = pendingCotizacionItems.filter(it => {
      if (conflictItem.stock_id && it.stock_id === conflictItem.stock_id) return false;
      if (!conflictItem.stock_id && it.nombre === conflictItem.nombre) return false;
      return true;
    });
    setPendingCotizacionItems(updated);

    if (stockConflictIndex + 1 < stockConflictItems.length) {
      setStockConflictIndex(prev => prev + 1);
    } else {
      setStockModalOpen(false);
      hydrateEditorFromCotizacion({
        ...pendingCotizacion,
        datos: {
          ...pendingCotizacion.datos,
          items: updated
        }
      });
      showNotification(`"${conflictItem.nombre}" removido de la cotización`, 'info');
    }
  };

  const handleStockCancel = () => {
    setStockModalOpen(false);
    setPendingCotizacion(null);
    setPendingCotizacionItems([]);
    setStockConflictItems([]);
  };

  // 6. Emitir Factura Directa desde la lista de cotizaciones
  const handleEmitirFacturaDirecta = async (cotizacionId) => {
    try {
      const res = await emitirFacturaCotizacion(cotizacionId);
      if (res && res.factura) {
        fetchCotizaciones();
      }
    } catch (err) {
      if (err.status === 400 || err.status === 409 || err.message?.includes('Stock') || err.message?.includes('insuficiente') || err.message?.includes('disponible')) {
        showNotification('Stock no disponible para facturación directa. Abriendo cotización para resolver...', 'info');
        await handleLoadCotizacionIntoEditor(cotizacionId);
      }
    }
  };

  // 7. Eliminar Cotización
  const handleDeleteCotizacion = async (cotizacionId) => {
    const confirmDel = window.confirm(`¿Estás seguro de eliminar la cotización #${cotizacionId}?`);
    if (!confirmDel) return;
    await deleteCotizacion(cotizacionId);
  };

  // 8. Ver Detalle de Cotización en Modal
  const handleOpenCotizacionDetail = async (cotiz) => {
    try {
      const detail = await api.getCotizacionDetail(cotiz.id);
      setSelectedCotizacion(detail || cotiz);
    } catch {
      setSelectedCotizacion(cotiz);
    }
  };

  const handleCreateFastClient = async (e) => {
    e.preventDefault();
    if (!newClienteNombre) return;
    const newClientPayload = {
      nombre: newClienteNombre,
      apellido: newClienteApellido || '',
      telefono: newClienteTelefono || '',
      domicilio: newClienteDomicilio || '',
      email: '',
      prioridad: false
    };

    const created = await createCliente(newClientPayload);
    if (created && (created.id || created._id)) {
      const createdId = created.id || created._id;
      setSelectedClienteId(createdId);
      setIsFastBilling(false);
      if (created.domicilio) {
        setDireccionEntrega(created.domicilio);
        setEntregaDomicilio(true);
      }
      showNotification(`Cliente "${created.nombre}" creado y seleccionado`, 'success');
    }

    setNewClienteNombre('');
    setNewClienteApellido('');
    setNewClienteTelefono('');
    setNewClienteDomicilio('');
    setShowClienteModal(false);
  };

  const handleAddAbono = async (e) => {
    e.preventDefault();
    if (!selectedFactura || !montoAbono) return;
    await addPago(selectedFactura.id, montoAbono, notaAbono);
    setMontoAbono('');
    setNotaAbono('');
  };

  const handleDeclararPerdida = async () => {
    if (!selectedFactura) return;
    const confirm = window.confirm('¿Estás seguro de declarar esta factura como pérdida? Esta acción marcará que el cliente no pagará el resto.');
    if (!confirm) return;
    await declararPerdida(selectedFactura.id);
  };

  const handlePerdonarDeuda = async () => {
    if (!selectedFactura) return;
    const confirm = window.confirm('¿Estás seguro de perdonar la deuda restante de esta factura?');
    if (!confirm) return;
    await perdonarDeuda(selectedFactura.id);
  };

  const filteredFacturas = (facturas || []).filter(f => {
    const matchSearch = (f.id || '').toLowerCase().includes(search.toLowerCase()) ||
                        (f.cliente_nombre || '').toLowerCase().includes(search.toLowerCase()) ||
                        (f.cliente_apellido || '').toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const filteredCotizaciones = (cotizaciones || []).filter(c => {
    const clientStr = `${c.cliente_nombre || ''} ${c.cliente_apellido || ''} ${c.cliente?.nombre || ''} ${c.cliente?.apellido || ''}`.toLowerCase();
    const matchSearch = (c.id || '').toLowerCase().includes(cotizacionSearch.toLowerCase()) ||
                        clientStr.includes(cotizacionSearch.toLowerCase());
    
    const matchEstado = cotizacionFilterEstado === 'todos' || (c.estado || 'pendiente').toLowerCase() === cotizacionFilterEstado.toLowerCase();
    return matchSearch && matchEstado;
  });

  return (
    <div className="page-container animate-fade-in">
      {/* Navegación por pestañas (POS / Cotizaciones / Historial Facturas) */}
      <div className="tab-navigation glass-panel">
        <button 
          className={`tab-button ${activeTab === 'new' ? 'active' : ''}`}
          onClick={() => setActiveTab('new')}
        >
          <ShoppingCart size={18} /> 
          {activeCotizacionId ? `Editor (#${activeCotizacionId})` : 'Nueva Factura / POS'} 
          {cart.length > 0 && <span className="tab-badge">{cart.length}</span>}
        </button>
        <button 
          className={`tab-button ${activeTab === 'cotizaciones' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('cotizaciones');
            fetchCotizaciones();
          }}
        >
          <FileText size={18} /> Cotizaciones ({cotizaciones.length})
        </button>
        <button 
          className={`tab-button ${activeTab === 'list' ? 'active' : ''}`}
          onClick={() => setActiveTab('list')}
        >
          <ReceiptText size={18} /> Historial de Facturas ({facturas.length})
        </button>
      </div>

      {/* PESTAÑA 1: NUEVA FACTURA / POS / EDITOR DE COTIZACIÓN */}
      {activeTab === 'new' && (
        <div className="pos-container">
          {/* Banner de Modo Edición de Cotización */}
          {activeCotizacionId && (
            <div className="active-cotizacion-banner glass-panel animate-fade-in">
              <div className="banner-left">
                <div className="banner-icon-wrap">
                  <BookmarkPlus size={20} className="text-primary" />
                </div>
                <div>
                  <div className="banner-title-row">
                    <strong>Editando Cotización #{activeCotizacionId}</strong>
                    <span className="badge-cotizacion-pendiente">Modo Edición</span>
                  </div>
                  <p className="banner-subtitle">
                    Los cambios realizados aquí pueden guardarse en la cotización o emitirse directamente como factura oficial.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-exit-cotizacion"
                onClick={handleExitCotizacionEditing}
                title="Salir del modo de edición de esta cotización"
              >
                <X size={16} /> Salir de Cotización
              </button>
            </div>
          )}

          <div className="pos-cart-panel glass-panel animate-fade-in">
            <h2>Productos en {activeCotizacionId ? 'Cotización' : 'Factura'}</h2>
            {cart.length === 0 ? (
              <div className="cart-empty">
                <ShoppingCart size={48} className="text-muted" />
                <p>El carrito está vacío.</p>
                <small>Ve al Catálogo o Stock para agregar productos a la factura o cotización.</small>
              </div>
            ) : (
              <div className="cart-items-list">
                {cart.map((item, index) => (
                  <div key={index} className="cart-item-card glass-panel">
                    <div className="cart-item-top">
                      {item.image_preview && (
                        <div className="cart-item-thumb">
                          <img src={item.image_preview} alt={item.nombre} />
                        </div>
                      )}
                      <div className="cart-item-main-details">
                        <div className="cart-item-header">
                          <div className="flex items-center gap-2">
                            <h4 className="cart-item-title">{item.nombre}</h4>
                            {item.isStock ? (
                              <span className="badge-item-tipo badge-tipo-stock">Stock</span>
                            ) : (
                              <span className="badge-item-tipo badge-tipo-encargo">Encargo</span>
                            )}
                          </div>
                          <button 
                            type="button" 
                            className="btn-remove-cart" 
                            onClick={() => removeFromCart(index)}
                            title="Eliminar producto"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div className="cart-item-specs-tags">
                          {item.area && <span className="cart-spec-badge">Área: {formatArea(item.area)}</span>}
                          {item.tipo_mueble && <span className="cart-spec-badge">Tipo: {item.tipo_mueble}</span>}
                          {item.material && <span className="cart-spec-badge">Material: {cleanFieldValue(item.material)}</span>}
                          {item.tela && <span className="cart-spec-badge">Tela: {cleanFieldValue(item.tela)}</span>}
                          {cleanFieldValue(item.color) && <span className="cart-spec-badge">Color: {cleanFieldValue(item.color)}</span>}
                        </div>

                        {item.descripcion && (
                          <p className="cart-item-desc-text">📝 {item.descripcion}</p>
                        )}
                      </div>
                    </div>

                    <div className="cart-item-bottom">
                      <span className="cart-item-unit-price">${formatCurrency(item.precio)} c/u</span>

                      <div className="cart-item-footer-controls">
                        <div className="qty-controls">
                          <button type="button" onClick={(e) => { e.stopPropagation(); updateCartQuantity(index, -1); }}>-</button>
                          <span>{item.cantidad}</span>
                          <button type="button" onClick={(e) => { e.stopPropagation(); updateCartQuantity(index, 1); }}>+</button>
                        </div>
                        <span className="item-subtotal-val">${formatCurrency(item.precio * item.cantidad)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {cart.length > 0 && (
              <button className="btn-clear-cart" onClick={clearCart}>
                Vaciar Carrito
              </button>
            )}
          </div>

          <div className="pos-checkout-panel glass-panel animate-fade-in">
            <h2>Detalles del Cliente y Emisión</h2>
            <form onSubmit={handleCreateInvoice} className="checkout-form">

              {/* SECCIÓN DE SELECCIÓN DE CLIENTE */}
              {!isFastBilling && (
                <div className="input-group client-picker-box">
                  <div className="label-row">
                    <label>Cliente de Factura / Cotización</label>
                    <button type="button" className="btn-link" onClick={() => setShowClienteModal(true)}>
                      <UserPlus size={14} /> Nuevo Cliente
                    </button>
                  </div>

                  {selectedClientObj ? (
                    <div className="client-selected-card animate-fade-in">
                      <div className="client-card-info">
                        <h4><UserCheck size={16} /> {selectedClientObj.nombre} {selectedClientObj.apellido}</h4>
                        <p>📞 {selectedClientObj.telefono || 'Sin teléfono'} {selectedClientObj.domicilio ? `| 🏠 ${selectedClientObj.domicilio}` : ''}</p>
                      </div>
                      <button type="button" className="btn-change-client" onClick={() => { setSelectedClienteId(''); setIsSelectingClient(true); }}>
                        Cambiar
                      </button>
                    </div>
                  ) : isSelectingClient ? (
                    <div className="client-picker-dropdown animate-fade-in">
                      <div className="client-picker-search">
                        <Search size={14} className="text-muted" />
                        <input 
                          type="text" 
                          placeholder="Buscar cliente por nombre o teléfono..." 
                          value={clientSearchText}
                          onChange={e => setClientSearchText(e.target.value)}
                          autoFocus
                        />
                      </div>

                      <div className="client-scroll-list">
                        {isSearchingClients && (
                          <div className="flex justify-center items-center p-4 text-gray-500">
                            <Loader2 size={20} className="animate-spin mr-2" />
                            Buscando...
                          </div>
                        )}
                        {!isSearchingClients && displayedClients.map(c => (
                          <div 
                            key={c.id} 
                            className="client-scroll-item"
                            onClick={() => {
                              setSelectedClienteId(c.id);
                              setIsSelectingClient(false);
                              if (c.domicilio) {
                                setDireccionEntrega(c.domicilio);
                              }
                            }}
                          >
                            <div>
                              <div className="client-item-name">{c.nombre} {c.apellido}</div>
                              <div className="client-item-phone">{c.telefono || 'Sin teléfono'}</div>
                            </div>
                            <span className="btn-pick-client">Seleccionar</span>
                          </div>
                        ))}

                        {!isSearchingClients && displayedClients.length === 0 && (
                          <div className="p-4 text-center text-sm text-gray-500">
                            No se encontraron clientes registrados.
                          </div>
                        )}
                      </div>

                      <button type="button" className="btn-cancel-picker" onClick={() => setIsSelectingClient(false)}>
                        Cancelar Selección
                      </button>
                    </div>
                  ) : (
                    <div className="client-picker-actions">
                      <button 
                        type="button" 
                        className="btn-select-client-trigger"
                        onClick={() => setIsSelectingClient(true)}
                      >
                        <Search size={16} /> Seleccionar Cliente Registrado
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* CASILLA FACTURACIÓN RÁPIDA */}
              <div className="checkbox-group">
                <label>
                  <input 
                    type="checkbox" 
                    checked={isFastBilling} 
                    onChange={e => {
                      setIsFastBilling(e.target.checked);
                      if (e.target.checked) {
                        setSelectedClienteId('');
                        setIsSelectingClient(false);
                      }
                    }} 
                  />
                  <strong>⚡ Venta / Cotización Rápida (Cliente Ocasional)</strong>
                </label>
              </div>

              {/* CAMPOS DE FACTURACIÓN RÁPIDA */}
              {isFastBilling && (
                <div className="fast-billing-fields animate-fade-in">
                  <div className="fast-billing-header">
                    <Zap size={14} /> Datos Rápidos del Cliente
                  </div>
                  
                  <div className="input-group">
                    <label>Nombre del Cliente *</label>
                    <input 
                      type="text" 
                      value={fastNombre} 
                      onChange={e => setFastNombre(e.target.value)} 
                      placeholder="Ej: Juan"
                      required={isFastBilling}
                    />
                  </div>

                  <div className="input-group">
                    <label>Apellido (Opcional)</label>
                    <input 
                      type="text" 
                      value={fastApellido} 
                      onChange={e => setFastApellido(e.target.value)} 
                      placeholder="Ej: Pérez"
                    />
                  </div>

                  <div className="input-group">
                    <label>Número Telefónico (Opcional)</label>
                    <input 
                      type="text" 
                      value={fastTelefono} 
                      onChange={e => setFastTelefono(formatPhoneInput(e.target.value))} 
                      placeholder="Ej: 809-555-0000"
                    />
                  </div>
                </div>
              )}

              <div className="input-group">
                <label>Garantía</label>
                <select value={garantiaHasta} onChange={e => setGarantiaHasta(e.target.value)}>
                  <option value="1 Año">1 Año de Garantía</option>
                  <option value="6 Meses">6 Meses de Garantía</option>
                  <option value="Sin Garantía">Sin Garantía</option>
                </select>
              </div>

              <div className="checkbox-group">
                <label>
                  <input 
                    type="checkbox" 
                    checked={entregaDomicilio} 
                    onChange={e => setEntregaDomicilio(e.target.checked)} 
                  />
                  Requiere Entrega a Domicilio
                </label>
              </div>

              {entregaDomicilio && (
                <div className="input-group animate-fade-in">
                  <label>Dirección de Entrega</label>
                  <input 
                    type="text" 
                    value={direccionEntrega} 
                    onChange={e => setDireccionEntrega(e.target.value)} 
                    placeholder="Ej: Av. Churchill #105"
                    required
                  />
                </div>
              )}

              <div className="checkout-totals">
                <div className="total-row">
                  <span>Monto Total</span>
                  <span className="total-amount">${formatCurrency(totalCart)}</span>
                </div>

                {/* Casilla ¿Pago Parcial? */}
                <div className="checkbox-group partial-payment-checkbox">
                  <label>
                    <input 
                      type="checkbox" 
                      checked={isPartialPayment} 
                      onChange={e => {
                        setIsPartialPayment(e.target.checked);
                        if (e.target.checked && !montoPagadoInput) {
                          setMontoPagadoInput(totalCart > 0 ? (totalCart / 2).toString() : '0');
                        }
                      }} 
                    />
                    <strong>¿Pago Parcial / Abono Inicial?</strong>
                  </label>
                </div>

                {!isPartialPayment ? (
                  <div className="payment-notice-full">
                    <CheckCircle size={16} className="text-green" />
                    <span>Por defecto con <strong>Pago Completo (${formatCurrency(totalCart)})</strong></span>
                  </div>
                ) : (
                  <div className="partial-payment-fields animate-fade-in">
                    <div className="input-group">
                      <label>Monto Abonado Inicial ($) *</label>
                      <input 
                        type="text" 
                        value={formatCurrencyInput(montoPagadoInput)} 
                        onChange={e => setMontoPagadoInput(parseCurrencyInput(e.target.value))} 
                        placeholder="Ej: 5,000"
                        required={isPartialPayment}
                      />
                    </div>

                    <div className="total-row rest">
                      <span>Balance Pendiente</span>
                      <span className="rest-amount">${formatCurrency(Math.max(0, totalCart - (parseFloat(montoPagadoInput) || 0)))}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* BOTONES DE ACCIÓN: FACTURA Y COTIZACIÓN */}
              <div className="pos-action-buttons-grid">
                <button 
                  type="submit" 
                  className="btn-action-primary btn-emit" 
                  disabled={cart.length === 0 || !hasPermission('facturas_emitir')}
                  title={!hasPermission('facturas_emitir') ? 'No tienes permiso para emitir facturas' : ''}
                >
                  <DollarSign size={18} /> {activeCotizacionId ? 'Emitir Factura Oficial' : 'Emitir Factura'}
                </button>

                {activeCotizacionId ? (
                  <button 
                    type="button" 
                    className="btn-action-secondary btn-quote"
                    onClick={handleGuardarCambiosCotizacion}
                    disabled={cart.length === 0 || !hasPermission('facturas_modificar')}
                    title="Guardar los cambios en esta cotización existente"
                  >
                    <BookmarkPlus size={18} /> Guardar Cambios en Cotización
                  </button>
                ) : (
                  <button 
                    type="button" 
                    className="btn-action-secondary btn-quote"
                    onClick={handleEmitirCotizacion}
                    disabled={cart.length === 0 || !hasPermission('facturas_emitir')}
                    title="Guardar como presupuesto/cotización sin alterar inventario ni producción"
                  >
                    <FileText size={18} /> Emitir Cotización
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: MÓDULO DE COTIZACIONES */}
      {activeTab === 'cotizaciones' && (
        <div className="cotizaciones-section animate-fade-in">
          <div className="filter-bar glass-panel">
            <div className="search-box">
              <Search size={18} />
              <input 
                type="text" 
                placeholder="Buscar cotización por ID o Cliente..." 
                value={cotizacionSearch} 
                onChange={e => setCotizacionSearch(e.target.value)} 
              />
            </div>

            <div className="filter-controls-row">
              <div className="filter-select-wrap">
                <label>Estado:</label>
                <select 
                  value={cotizacionFilterEstado} 
                  onChange={e => setCotizacionFilterEstado(e.target.value)}
                  className="select-filter"
                >
                  <option value="todos">Todos los Estados</option>
                  <option value="pendiente">Pendientes</option>
                  <option value="facturada">Facturadas</option>
                </select>
              </div>

              <button 
                type="button" 
                className="btn-refresh-list"
                onClick={() => fetchCotizaciones()}
                title="Actualizar listado de cotizaciones"
              >
                <RefreshCw size={16} /> Recargar
              </button>
            </div>
          </div>

          <div className="facturas-table-container glass-panel">
            <table className="facturas-table cotizaciones-table">
              <thead>
                <tr>
                  <th>ID Cotización</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Total Presupuestado</th>
                  <th>Ítems</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredCotizaciones.map(cot => {
                  const isFacturada = (cot.estado || '').toLowerCase() === 'facturada';
                  const clientName = [
                    cot.cliente_nombre || cot.cliente?.nombre || '',
                    cot.cliente_apellido || cot.cliente?.apellido || ''
                  ].filter(Boolean).join(' ').trim() || 'Cliente Ocasional';

                  const dateStr = cot.created_at
                    ? new Date(cot.created_at).toLocaleDateString('es-DO', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric'
                      })
                    : 'N/A';

                  return (
                    <tr key={cot.id}>
                      <td><strong>#{cot.id}</strong></td>
                      <td>{dateStr}</td>
                      <td>{clientName}</td>
                      <td className="font-semibold">${formatCurrency(cot.total)}</td>
                      <td>
                        <span className="items-count-badge">
                          {cot.items_count || (cot.datos?.items?.length || 1)} ítem{(cot.items_count !== 1 && (cot.datos?.items?.length !== 1)) ? 's' : ''}
                        </span>
                      </td>
                      <td>
                        {isFacturada ? (
                          <span className="badge-cotizacion-facturada" title={`Factura: #${cot.factura_id || ''}`}>
                            Facturada
                          </span>
                        ) : (
                          <span className="badge-cotizacion-pendiente">
                            Pendiente
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="table-actions-cell">
                          {/* 1. WhatsApp (Acción rápida para enviar cotización) */}
                          <button 
                            className="btn-table-action btn-table-whatsapp" 
                            onClick={() => handleSendCotizacionWhatsApp(cot)}
                            title="Compartir cotización por WhatsApp"
                          >
                            <MessageCircle size={15} /> WhatsApp
                          </button>

                          {/* 2. Emitir Factura Directa */}
                          {!isFacturada && (
                            <button 
                              className="btn-table-action btn-table-emit" 
                              onClick={() => handleEmitirFacturaDirecta(cot.id)}
                              disabled={!hasPermission('facturas_emitir')}
                              title="Emitir factura oficial y descontar stock"
                            >
                              <Zap size={15} /> Facturar
                            </button>
                          )}

                          {/* 3. Cargar en Editor */}
                          <button 
                            className="btn-table-action" 
                            onClick={() => handleLoadCotizacionIntoEditor(cot.id)}
                            title="Cargar en editor para modificar o revisar disponibilidad"
                          >
                            <Edit3 size={15} /> Cargar en Editor
                          </button>

                          {/* 4. Ver Detalle */}
                          <button 
                            className="btn-table-action" 
                            onClick={() => handleOpenCotizacionDetail(cot)}
                            title="Ver detalles completos de la cotización"
                          >
                            <Eye size={15} /> Ver
                          </button>

                          {/* 5. Eliminar */}
                          <button 
                            className="btn-table-action btn-table-delete" 
                            onClick={() => handleDeleteCotizacion(cot.id)}
                            disabled={!hasPermission('facturas_modificar')}
                            title="Eliminar cotización"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredCotizaciones.length === 0 && (
              <div className="empty-state">
                <FileText size={42} className="text-muted" style={{ margin: '0 auto 0.75rem auto' }} />
                <p>No hay cotizaciones registradas con los criterios seleccionados.</p>
                <small>Usa el botón "Emitir Cotización" desde el editor para crear una nueva.</small>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 3: HISTORIAL DE FACTURAS */}
      {activeTab === 'list' && (
        <div className="facturas-history animate-fade-in">
          <div className="filter-bar glass-panel">
            <div className="search-box">
              <Search size={18} />
              <input 
                type="text" 
                placeholder="Buscar factura por Folio o Cliente..." 
                value={search} 
                onChange={e => setSearch(e.target.value)} 
              />
            </div>
          </div>

          <div className="facturas-table-container glass-panel">
            <table className="facturas-table">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Cliente</th>
                  <th>Tipo Pago</th>
                  <th>Total</th>
                  <th>Pagado</th>
                  <th>Balance</th>
                  <th>Garantía</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredFacturas.map(fact => {
                  const pendiente = Math.max(0, (fact.total || 0) - (fact.monto_pagado || 0));
                  const isPartial = fact.pago_parcial === 1 || (pendiente > 0 && fact.monto_pagado < fact.total);
                  return (
                    <tr key={fact.id}>
                      <td><strong>#{fact.id}</strong></td>
                      <td>{fact.cliente_nombre} {fact.cliente_apellido}</td>
                      <td>
                        {isPartial ? (
                          <span className="badge-pago-parcial">Pago Parcial</span>
                        ) : (
                          <span className="badge-pago-completo">Pago Completo</span>
                        )}
                      </td>
                      <td>${formatCurrency(fact.total)}</td>
                      <td className="text-success">${formatCurrency(fact.monto_pagado)}</td>
                      <td className={pendiente > 0 ? "text-amber" : "text-muted"}>${formatCurrency(pendiente)}</td>
                      <td><span className="garantia-badge">{fact.garantia_hasta || '1 Año'}</span></td>
                      <td>
                        <button className="btn-table-action" onClick={() => setSelectedFactura(fact)}>
                          <Eye size={16} /> Ver / Abonar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredFacturas.length === 0 && (
              <div className="empty-state">
                <p>No hay facturas registradas con esos criterios.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Nuevo Cliente Rápido via React Portal */}
      {showClienteModal && createPortal(
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <h2>Registrar Nuevo Cliente</h2>
              <button className="btn-icon" onClick={() => setShowClienteModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateFastClient} className="modal-form">
              <div className="form-row">
                <div className="input-group">
                  <label>Nombre</label>
                  <input type="text" value={newClienteNombre} onChange={e => setNewClienteNombre(e.target.value)} required />
                </div>
                <div className="input-group">
                  <label>Apellido</label>
                  <input type="text" value={newClienteApellido} onChange={e => setNewClienteApellido(e.target.value)} />
                </div>
              </div>
              <div className="input-group">
                <label>Teléfono</label>
                <input type="text" value={newClienteTelefono} onChange={e => setNewClienteTelefono(formatPhoneInput(e.target.value))} />
              </div>
              <div className="input-group">
                <label>Domicilio</label>
                <input type="text" value={newClienteDomicilio} onChange={e => setNewClienteDomicilio(e.target.value)} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowClienteModal(false)}>Cancelar</button>
                <button type="submit" className="btn-action-primary">Guardar Cliente</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Detalle de Cotización via React Portal */}
      {selectedCotizacion && createPortal(
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <h2>Cotización #{selectedCotizacion.id}</h2>

                <button
                  type="button"
                  className="btn-download-invoice"
                  style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', color: 'var(--color-primary)' }}
                  onClick={() => {
                    const id = selectedCotizacion.id;
                    setSelectedCotizacion(null);
                    handleLoadCotizacionIntoEditor(id);
                  }}
                  title="Cargar esta cotización en el editor"
                >
                  <Edit3 size={14} /> Cargar en Editor
                </button>
              </div>
              <button className="btn-icon" onClick={() => setSelectedCotizacion(null)}><X size={20} /></button>
            </div>

            <div className="factura-modal-body">
              <p>
                <strong>Cliente:</strong> {
                  [
                    selectedCotizacion.cliente_nombre || selectedCotizacion.cliente?.nombre,
                    selectedCotizacion.cliente_apellido || selectedCotizacion.cliente?.apellido
                  ].filter(Boolean).join(' ') || 'Cliente Ocasional'
                }
              </p>

              <p>
                <strong>Fecha:</strong> {
                  selectedCotizacion.created_at 
                    ? new Date(selectedCotizacion.created_at).toLocaleString('es-DO') 
                    : 'N/A'
                }
              </p>

              <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '0.5rem' }}>Artículos Presupuestados:</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', backgroundColor: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                  {(selectedCotizacion.datos?.items || selectedCotizacion.items || []).map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', fontSize: '0.9rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                      <div 
                        style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', padding: '0.25rem 0' }}
                        onClick={() => setExpandedCotizItemId(expandedCotizItemId === idx ? null : idx)}
                      >
                        <div>
                          <strong>{it.cantidad || 1}x {it.nombre}</strong> <br/>
                          <small style={{ color: 'var(--text-secondary)' }}>Haz clic para ver detalles</small>
                        </div>
                        <div style={{ fontWeight: 600 }}>${formatCurrency(it.subtotal || ((parseFloat(it.precio) || 0) * (parseInt(it.cantidad) || 1)))}</div>
                      </div>
                      
                      {expandedCotizItemId === idx && (
                        <div className="item-detail-accordion" style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--primary-color)' }}>
                          <p style={{ margin: '0 0 0.25rem 0' }}><strong>Tipo:</strong> {it.tipo === 'stock' ? 'Producto en Stock' : 'Encargo Personalizado'}</p>
                          <p style={{ margin: '0 0 0.25rem 0' }}><strong>Descripción:</strong> {it.descripcion || 'Sin descripción'}</p>
                          <p style={{ margin: '0 0 0.25rem 0' }}><strong>Área / Tipo:</strong> {formatArea(it.area)} / {it.tipo_mueble || it.tipo}</p>
                          {cleanFieldValue(it.color) && <p style={{ margin: '0 0 0.25rem 0' }}><strong>Color:</strong> {cleanFieldValue(it.color)}</p>}
                          {formatMaterialAndTela(it.material, it.tela) && <p style={{ margin: '0 0 0.5rem 0' }}><strong>{formatMaterialAndTela(it.material, it.tela)}</strong></p>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <p><strong>Total Cotizado:</strong> ${formatCurrency(selectedCotizacion.total)} RD$</p>
              
              <div style={{ marginTop: '0.75rem' }}>
                <strong>Estado: </strong>
                {selectedCotizacion.estado === 'facturada' ? (
                  <span className="badge-cotizacion-facturada">Facturada (Folio: #{selectedCotizacion.factura_id || ''})</span>
                ) : (
                  <span className="badge-cotizacion-pendiente">Pendiente de Aprobación</span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
                <button
                  id={`btn-share-cotiz-whatsapp-${selectedCotizacion.id}`}
                  className={`btn-download-invoice btn-download-whatsapp ${copiedCotizacionWhatsapp ? 'is-copied' : ''}`}
                  onClick={() => handleSendCotizacionWhatsApp(selectedCotizacion)}
                  title="Copiar o enviar cotización en formato de texto para WhatsApp"
                  style={{ padding: '0.65rem 1.1rem', fontSize: '0.9rem' }}
                >
                  {copiedCotizacionWhatsapp ? (
                    <><Check size={16} /> ¡Copiado!</>
                  ) : (
                    <><MessageCircle size={16} /> Enviar por WhatsApp</>
                  )}
                </button>

                <button
                  type="button"
                  className="btn-action-secondary"
                  onClick={() => {
                    setSelectedCotizacion(null);
                    handleLoadCotizacionIntoEditor(selectedCotizacion.id);
                  }}
                >
                  <Edit3 size={16} /> Cargar en Editor
                </button>

                {selectedCotizacion.estado !== 'facturada' && hasPermission('facturas_emitir') && (
                  <button
                    type="button"
                    className="btn-action-primary"
                    onClick={() => {
                      const cotId = selectedCotizacion.id;
                      setSelectedCotizacion(null);
                      handleEmitirFacturaDirecta(cotId);
                    }}
                  >
                    <Zap size={16} /> Emitir Factura Directa
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Detalle de Factura / Abono via React Portal */}
      {fullSelectedFactura && createPortal(
        <div className="modal-overlay">
          <div className="modal-content glass-panel animate-fade-in">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h2>Factura #{fullSelectedFactura.id}</h2>

                <button
                  id={`btn-download-pdf-${fullSelectedFactura.id}`}
                  className="btn-download-invoice btn-download-pdf"
                  onClick={() => handleDownloadPdf(fullSelectedFactura.id)}
                  disabled={downloadingPdf}
                  title="Descargar factura en PDF"
                >
                  {downloadingPdf
                    ? <><Loader2 size={14} className="spin-icon" /> Generando...</>
                    : <><FileDown size={14} /> PDF</>}
                </button>

                <button
                  id={`btn-download-png-${fullSelectedFactura.id}`}
                  className="btn-download-invoice btn-download-png"
                  onClick={() => handleDownloadPng(fullSelectedFactura.id)}
                  disabled={downloadingPng}
                  title="Descargar factura como imagen PNG"
                >
                  {downloadingPng
                    ? <><Loader2 size={14} className="spin-icon" /> Generando...</>
                    : <><Image size={14} /> PNG</>}
                </button>

                <button
                  id={`btn-share-whatsapp-${fullSelectedFactura.id}`}
                  className={`btn-download-invoice btn-download-whatsapp ${copiedWhatsapp ? 'is-copied' : ''}`}
                  onClick={() => handleSendWhatsApp(fullSelectedFactura)}
                  title="Copiar o enviar factura en formato de texto para WhatsApp"
                >
                  {copiedWhatsapp ? (
                    <><Check size={14} /> ¡Copiado!</>
                  ) : (
                    <><MessageCircle size={14} /> WhatsApp</>
                  )}
                </button>
              </div>
              <button className="btn-icon" onClick={() => setSelectedFactura(null)}><X size={20} /></button>
            </div>

            <div className="factura-modal-body">
              <p><strong>Cliente:</strong> {fullSelectedFactura.cliente_nombre} {fullSelectedFactura.cliente_apellido}</p>
              
              <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '0.5rem' }}>Artículos:</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', backgroundColor: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                  {groupedSelectedItems && groupedSelectedItems.length > 0 ? (
                    groupedSelectedItems.map(it => (
                      <div key={it.ids[0]} style={{ display: 'flex', flexDirection: 'column', fontSize: '0.9rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                        <div 
                          style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', padding: '0.25rem 0' }}
                          onClick={() => setExpandedItemId(expandedItemId === it.id ? null : it.id)}
                        >
                          <div>
                            <strong>{it.cantidad}x {it.nombre}</strong> <br/>
                            <small style={{ color: 'var(--text-secondary)' }}>Haz clic para ver detalles</small>
                          </div>
                          <div style={{ fontWeight: 600 }}>${formatCurrency(it.subtotal)}</div>
                        </div>
                        
                        {expandedItemId === it.id && (
                          <div className="item-detail-accordion" style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--primary-color)' }}>
                            <p style={{ margin: '0 0 0.25rem 0' }}><strong>Descripción:</strong> {it.descripcion || 'Sin descripción'}</p>
                            <p style={{ margin: '0 0 0.25rem 0' }}><strong>Área / Tipo:</strong> {formatArea(it.area)} / {it.tipo_mueble || it.tipo}</p>
                            {cleanFieldValue(it.color) && <p style={{ margin: '0 0 0.25rem 0' }}><strong>Color:</strong> {cleanFieldValue(it.color)}</p>}
                            {formatMaterialAndTela(it.material, it.tela) && <p style={{ margin: '0 0 0.5rem 0' }}><strong>{formatMaterialAndTela(it.material, it.tela)}</strong></p>}
                            
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: '1fr', gap: '0.25rem' }}>
                              <span><strong>Creado:</strong> {it.created_at ? new Date(it.created_at).toLocaleDateString() : 'N/A'}</span>
                              <span><strong>En Producción:</strong> {it.ids.length > 1 ? 'Varios ítems' : (it.fecha_procesando ? new Date(it.fecha_procesando).toLocaleDateString() : 'Aún no')}</span>
                              <span><strong>Terminado:</strong> {it.ids.length > 1 ? 'Varios ítems' : (it.fecha_procesado ? new Date(it.fecha_procesado).toLocaleDateString() : 'Aún no')}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>No hay artículos disponibles o aún no se han cargado.</p>
                  )}
                </div>
              </div>

              <p><strong>Total Factura:</strong> ${formatCurrency(fullSelectedFactura.total)}</p>
              <p><strong>Total Abonado:</strong> ${formatCurrency(fullSelectedFactura.monto_pagado)}</p>
              <p><strong>Balance Pendiente:</strong> ${formatCurrency(Math.max(0, (fullSelectedFactura.total || 0) - (fullSelectedFactura.monto_pagado || 0)))}</p>

              {fullSelectedFactura.declarado_perdida === 1 && (
                <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#fee2e2', color: '#b91c1c', borderRadius: 'var(--radius-sm)', border: '1px solid #fca5a5' }}>
                  <strong>⚠️ Factura Declarada como Pérdida</strong> (Cliente inactivo/desaparecido)
                </div>
              )}

              {fullSelectedFactura.declarado_perdonado === 1 && (
                <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: 'var(--radius-sm)', border: '1px solid #86efac' }}>
                  <strong>✅ Deuda Perdonada</strong> (Saldo restante cubierto internamente)
                </div>
              )}

              {!fullSelectedFactura.declarado_perdida && !fullSelectedFactura.declarado_perdonado && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                  {hasPermission('facturas_modificar') && Math.max(0, (fullSelectedFactura.total || 0) - (fullSelectedFactura.monto_pagado || 0)) > 0 && (
                    <button type="button" className="btn-action-secondary" onClick={handleDeclararPerdida} style={{ color: 'var(--danger-color)', borderColor: 'var(--danger-color)' }}>
                      Declarar Pérdida
                    </button>
                  )}
                  {hasPermission('facturas_modificar') && Math.max(0, (fullSelectedFactura.total || 0) - (fullSelectedFactura.monto_pagado || 0)) > 0 && (
                    <button type="button" className="btn-action-secondary" onClick={handlePerdonarDeuda} style={{ color: '#15803d', borderColor: '#15803d' }}>
                      Perdonar Deuda
                    </button>
                  )}
                </div>
              )}

              {!fullSelectedFactura.declarado_perdida && !fullSelectedFactura.declarado_perdonado && Math.max(0, (fullSelectedFactura.total || 0) - (fullSelectedFactura.monto_pagado || 0)) > 0 && (
                <form onSubmit={handleAddAbono} className="abono-form" style={{ marginTop: '1rem' }}>
                  <h4>Registrar Nuevo Abono</h4>
                  <div className="input-group">
                    <label>Monto a Abonar ($)</label>
                    <input 
                      type="text" 
                      value={formatCurrencyInput(montoAbono)} 
                      onChange={e => setMontoAbono(parseCurrencyInput(e.target.value))} 
                      placeholder="Ej: 5,000" 
                      required 
                    />
                  </div>
                  <div className="input-group">
                    <label>Nota / Método</label>
                    <input 
                      type="text" 
                      value={notaAbono} 
                      onChange={e => setNotaAbono(e.target.value)} 
                      placeholder="Ej: Efectivo / Transferencia" 
                    />
                  </div>
                  <button 
                    type="submit" 
                    className="btn-action-primary"
                    disabled={!hasPermission('facturas_emitir')}
                    title={!hasPermission('facturas_emitir') ? 'No tienes permiso para registrar abonos' : ''}
                  >
                    <DollarSign size={16} /> Guardar Abono
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Inteligente de Conversión de Stock a Encargo */}
      <StockConversionModal
        isOpen={stockModalOpen}
        conflictItems={stockConflictItems}
        currentIndex={stockConflictIndex}
        onConvert={handleStockConvert}
        onConvertAll={handleStockConvertAll}
        onRemove={handleStockRemove}
        onCancel={handleStockCancel}
      />
    </div>
  );
}

export default Invoices;
