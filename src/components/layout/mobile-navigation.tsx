"use client";
import {X} from "lucide-react";
import {Modal,useModalClose} from "@/components/ui/modal";
import type {NavigationState} from "@/hooks/use-navigation";
import {Brand} from "./brand";
import {Navigation} from "./sidebar";
import {iconButton,shellHeaderHeight} from "./layout-styles";
import {cx} from "@/components/ui/classes";
function DrawerClose({onClose}:{onClose:()=>void}){const close=useModalClose();return <button type="button" className={iconButton} aria-label="Close navigation" onClick={close??onClose}><X aria-hidden="true" className="size-5"/></button>;}
export function MobileNavigation({navigation,onClose}:{navigation:NavigationState;onClose:()=>void}){
 return <Modal titleId="mm-navigation-title" onClose={onClose} drawer>
  <div className="flex h-full min-h-0 flex-col">
   <div id="mm-navigation-title" className={cx("flex items-center justify-between gap-2 border-b border-solid border-mm-border px-3",shellHeaderHeight)}><Brand/><DrawerClose onClose={onClose}/></div>
   <Navigation navigation={navigation} onSelect={onClose}/>
  </div>
 </Modal>;
}
