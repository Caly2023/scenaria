import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { BottomSheet, type BottomSheetMethods } from '@expo/ui/community/bottom-sheet';
import { colors } from '@/lib/theme';

const LockContext = createContext<(isLocked: boolean) => void>(() => undefined);

/** For what a sheet contains: while `isLocked`, a swipe cannot close it and lose what was written, only its buttons can. */
export function useSheetLock(isLocked: boolean) {
  const lock = use(LockContext);
  useEffect(() => {
    lock(isLocked);
    return () => lock(false);
  }, [lock, isLocked]);
}

interface SheetProps<T> {
  /** What the sheet is about; null closes it. */
  value: T | null;
  onClose: () => void;
  /** Its heights, lowest first. Without any, it is as tall as its content. */
  snapPoints?: (value: T) => string[] | undefined;
  children: (value: T) => ReactNode;
}

/**
 * The phone's own bottom sheet (SwiftUI on iPhone, Material on Android), with
 * React Native content. It stays mounted and keeps its content until it is
 * fully closed: removed while open, it could stay stuck over the app.
 */
export function Sheet<T>({ value, onClose, snapPoints, children }: SheetProps<T>) {
  const ref = useRef<BottomSheetMethods>(null);
  const [shown, setShown] = useState(value);
  const [isLocked, setIsLocked] = useState(false);
  if (value !== null && value !== shown) setShown(value);
  const isOpen = value !== null;

  useEffect(() => {
    if (isOpen) ref.current?.present();
    else ref.current?.close();
  }, [isOpen]);

  return (
    <BottomSheet
      ref={ref}
      index={-1}
      snapPoints={shown === null ? undefined : snapPoints?.(shown)}
      enablePanDownToClose={!isLocked}
      backgroundStyle={styles.background}
      onClose={() => {
        setShown(null);
        onClose();
      }}
    >
      {shown === null ? null : <LockContext value={setIsLocked}>{children(shown)}</LockContext>}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: colors.surfaceRaised },
});
