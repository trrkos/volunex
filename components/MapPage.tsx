import React from 'react';
import { PageContainer } from './ui/Layouts';
import { useTranslation } from 'react-i18next';

/** Страница по маршруту /map. Макет карты убран; контент можно добавить позже. */
export const MapPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <PageContainer>
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <p className="text-stone-500 font-medium">
          {t('map.placeholder', 'Здесь скоро появится новый раздел.')}
        </p>
      </div>
    </PageContainer>
  );
};
