import { memo, useRef } from 'react'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'
import { useI18n } from '@/lang'
import Btn from './Btn'


export default memo(() => {
  const modalRef = useRef<TimeoutExitEditModalType>(null)

  const timeInfo = useTimeInfo()
  const t = useI18n()

  const handleShow = () => {
    modalRef.current?.show()
  }

  return (
    <>
      <Btn
        label={t('play_detail_header_timer')}
        color={timeInfo.active ? '#C4F8DC' : '#F5FAF8'}
        onPress={handleShow}
      />
      <TimeoutExitEditModal ref={modalRef} timeInfo={timeInfo} />
    </>
  )
})
