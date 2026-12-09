import Btn from './Btn'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useI18n } from '@/lang'

export default () => {
  const t = useI18n()
  const openComments = () => {
    const componentId = commonState.componentIds.playDetail
    if (componentId) navigations.pushCommentScreen(componentId)
  }

  return <Btn icon="comment" accessibilityLabel={t('comment_button')} onPress={openComments} />
}
