<script setup lang="ts">
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { ticketStatus, type Ticket } from '@/composables/useTickets'
import Perforation from './Perforation.vue'

defineProps<{ ticket: Ticket }>()
</script>

<template>
  <RouterLink
    :to="{ name: 'Tickets', params: { anmeldungId: ticket.id } }"
    class="relative flex min-h-[92px] flex-1 basis-[280px] items-stretch overflow-hidden rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 lg:min-h-[104px]"
    :class="ticket.status === 'BESTAETIGT' ? 'bg-primary-100 dark:bg-primary-950' : 'bg-slate-100 dark:bg-slate-800'"
  >
    <span class="flex min-w-0 grow items-center gap-3 px-4 py-3.5 lg:gap-3.5 lg:px-5 lg:py-4">
      <UserLogo
        :firstname="ticket.person.firstname"
        :lastname="ticket.person.lastname"
        :photo-id="ticket.person.photoId"
        css-classes="size-11 shrink-0 rounded-full [&>div]:bg-white [&>div]:text-lg [&>div]:font-semibold [&>div]:text-primary-800 lg:size-12"
      />
      <span class="min-w-0">
        <b class="block truncate text-xl font-[650] leading-6">{{ ticket.person.firstname }}</b>
        <span
          :class="
            ticket.status === 'BESTAETIGT' ? 'text-primary-900 dark:text-primary-300' : 'text-slate-600 dark:text-gray-400'
          "
          >{{ ticketStatus[ticket.status].text }}</span
        >
      </span>
    </span>
    <Perforation klein />
    <span
      class="flex w-[82px] shrink-0 items-center justify-center lg:w-[92px]"
      :class="
        ticket.status === 'BESTAETIGT' ? 'text-primary-700 dark:text-primary-400' : 'text-slate-600 dark:text-gray-400'
      "
    >
      <component
        :is="ticketStatus[ticket.status].icon"
        class="size-8 stroke-2"
        aria-hidden="true"
      />
    </span>
  </RouterLink>
</template>
