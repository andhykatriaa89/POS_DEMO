import React from 'react';
import { CartItem } from '../types';

interface ReceiptPrintProps {
  items: CartItem[];
  cartTotal: number;
  taxAmount: number;
  finalTotal: number;
  taxRate: number;
  isTaxEnabled: boolean;
  storeSettings: {
    name: string;
    address: string;
    receiptWidth: string;
  };
  transactionId?: number | string;
  dateStr?: string;
  shippingFee?: number;
  paymentMethod?: string;
  areaId?: string;
  cashierName?: string;
  customerName?: string;
  amountTendered?: number;
  changeAmount?: number;
}

const ReceiptPrint: React.FC<ReceiptPrintProps> = ({
  items,
  cartTotal,
  taxAmount,
  finalTotal,
  taxRate,
  isTaxEnabled,
  storeSettings,
  transactionId = "NEW",
  dateStr = new Date().toLocaleString(),
  shippingFee = 0,
  paymentMethod = "Modal Kas",
  areaId = "receipt-print-area",
  cashierName,
  customerName,
  amountTendered = 0,
  changeAmount = 0
}) => {
  // width: 57mm -> ~200px, 47mm -> ~170px (approx at 96dpi)
  // In print mode, width 100% inside @page margin 0 adapts to the paper.
  const maxWidthClass = storeSettings.receiptWidth === '47mm' ? 'max-w-[170px]' : 'max-w-[200px]';

  return (
    <div id={areaId} className={`bg-white text-black font-mono text-xs mx-auto p-2 ${maxWidthClass}`}>
      {/* HEADER */}
      <div className="text-center mb-4">
        <h1 className="font-black text-lg m-0">{storeSettings.name}</h1>
        <p className="text-[10px] m-0">{storeSettings.address}</p>
        <p className="text-[10px] m-0 mt-2">
          {dateStr} <br />
          TX: #{transactionId}
          {cashierName && <><br />Kasir: {cashierName}</>}
          {customerName && <><br />Cust: {customerName}</>}
        </p>
      </div>

      <hr className="border-t border-dashed border-black mb-2" />

      {/* ITEMS */}
      <table className="w-full text-left mb-2">
        <tbody>
          {items.map((item, idx) => (
            <React.Fragment key={idx}>
              <tr>
                <td colSpan={3} className="pt-1 font-bold">{item.name}</td>
              </tr>
              <tr>
                <td className="w-8">{item.quantity}x</td>
                <td>{item.price.toLocaleString('id-ID')}</td>
                <td className="text-right">{(item.price * item.quantity).toLocaleString('id-ID')}</td>
              </tr>
            </React.Fragment>
          ))}
        </tbody>
      </table>

      <hr className="border-t border-dashed border-black my-2" />

      {/* TOTALS */}
      <table className="w-full text-right mb-4">
        <tbody>
          <tr>
            <td className="w-full text-left pb-1">Subtotal</td>
            <td>{cartTotal.toLocaleString('id-ID')}</td>
          </tr>
          {isTaxEnabled && (
            <tr>
              <td className="text-left pb-1">Tax ({taxRate}%)</td>
              <td>{taxAmount.toLocaleString('id-ID')}</td>
            </tr>
          )}
          {shippingFee > 0 && (
            <tr>
              <td className="text-left pb-1">Ongkir</td>
              <td>{shippingFee.toLocaleString('id-ID')}</td>
            </tr>
          )}
          <tr>
            <td className="font-bold text-left pt-1">TOTAL</td>
            <td className="font-bold text-sm pt-1">{finalTotal.toLocaleString('id-ID')}</td>
          </tr>
          <tr>
            <td className="text-left pt-2 pb-1 text-[10px] uppercase text-gray-500">Payment</td>
            <td className="text-right pt-2 pb-1 text-[10px] font-bold uppercase">{paymentMethod}</td>
          </tr>
          {paymentMethod === 'Modal Kas' && amountTendered > 0 && (
            <>
              <tr>
                <td className="text-left pb-1 text-[10px] uppercase text-gray-500">Tunai</td>
                <td className="text-right pb-1 text-[10px] font-bold">{amountTendered.toLocaleString('id-ID')}</td>
              </tr>
              <tr>
                <td className="text-left pb-1 text-[10px] uppercase text-gray-500">Kembali</td>
                <td className="text-right pb-1 text-[10px] font-bold">{changeAmount.toLocaleString('id-ID')}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      <hr className="border-t border-dashed border-black mb-2" />

      {/* FOOTER */}
      <div className="text-center mt-4">
        <p className="font-bold">THANK YOU</p>
        <p className="text-[10px] mt-1">Please come again!</p>
      </div>
    </div>
  );
};

export default ReceiptPrint;
