import React from "react";
import { Sparkles } from "lucide-react";

export default function ComingSoon() {
  return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="text-center">
        <div className="w-20 h-20 bg-yellow-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Sparkles className="w-10 h-10 text-yellow-600" />
        </div>
        <h1 className="text-3xl font-bold text-slate-800 mb-3">בקרוב!</h1>
        <p className="text-slate-500 max-w-md mx-auto">
          הפיצ'ר הזה נמצא בפיתוח ויהיה זמין בקרוב. הישארו מעודכנים!
        </p>
      </div>
    </div>
  );
}